/**
 * Processus principal Electron.js
 * PhysioCare - Gestion de Cabinet de MÃ©decine Physique et Fonctionnelle
 */

import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeDatabase, closeDatabase, query, queryOne, getCurrentMode } from './database-unified.js';
import { seedTestData } from './database.js';
import { 
  validateLicense, 
  activateLicense, 
  deactivateLicense,
  checkLicenseAtStartup,
  getLicenseStatus
} from './license-manager.js';
import { handlePatientEvents } from './handlers/patient-handler.js';
import { handleConsultationEvents } from './handlers/consultation-handler.js';
import { handlePrescriptionEvents } from './handlers/prescription-handler.js';
import { handleSickLeaveEvents } from './handlers/sick-leave-handler.js';
import { handleAppointmentEvents } from './handlers/appointment-handler.js';
import { handleSettingsEvents } from './handlers/settings-handler.js';
import { handleUserEvents } from './handlers/user-handler.js';
import { handlePaymentEvents } from './handlers/payment-handler.js';
import { handleFileEvents } from './handlers/file-handler.js';
import { setupPDFHandlers } from './handlers/pdf-handler.js';
import { handleDocumentEvents } from './handlers/document-handler.js';
import { handleExpenseEvents } from './handlers/expense-handler.js';
import { handleInventoryEvents } from './handlers/inventory-handler.js';
import { handleAnalysisEvents } from './handlers/analysis-handler.js';
import { handleDebtEvents } from './handlers/debt-handler.js';
import { handleMedicationEvents } from './handlers/medication-handler.js';
import { handleNotificationEvents } from './handlers/notification-handler.js';
import { handleRehabilitationEvents } from './handlers/rehabilitation-handler.js';
import { handleWaitingRoomEvents } from './handlers/waiting-room-handler.js';
import { handlePackageEvents } from './handlers/package-handler.js';
import { handleDentistEvents } from './handlers/dentist-handler.js';
import { handleSMSEvents } from './handlers/sms-handler.js';
import { handleCloudSyncEvents } from './handlers/cloud-sync-handler.js';
import { handlePrintEvents } from './handlers/print-handler.js';
import { setupOllamaHandlers, startOllamaServer } from './services/ollama-service.js';
import { setupDbConfigHandlers, createDbConfigWindow, isMariaDBMode, loadDatabaseConfig } from './handlers/db-config-handler.js';
import {
  handlePublicBookingEvents,
  initializePublicBookingServer,
  stopPublicBookingServer
} from './services/public-booking-service.js';
import { getResponsiveWindowBounds, applyWindowPresentation } from './window-utils.js';
import fs from 'fs';

function normalizeTerminalText(value) {
  let text = String(value ?? '');

  if (/[ÃÂâðÔ├]/.test(text)) {
    try {
      const repaired = Buffer.from(text, 'latin1').toString('utf8');
      if (repaired && !repaired.includes('\uFFFD')) {
        text = repaired;
      }
    } catch (_) {
      // Keep original text if repair fails.
    }
  }

  return text
    .replace(/[\u200D\uFE0F]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\u2026/g, '...')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/['"`]{2,}/g, '')
    .replace(/\bKin(?=(?:\b|\s+(?:staff|tables|session|sessions)))/g, 'Kine')
    .split('\n')
    .map((line) => line
      .replace(/^[^A-Za-z0-9[(]+/g, '')
      .replace(/([A-Za-z0-9])[`'"|\\/.,;:~_-]{2,}([A-Za-z0-9])/g, '$1 $2')
      .replace(/[ \t]+$/g, '')
    )
    .join('\n');
}

function sanitizeConsoleArg(arg) {
  if (typeof arg === 'string') {
    return normalizeTerminalText(arg);
  }

  if (arg instanceof Error) {
    return normalizeTerminalText(arg.stack || arg.message || String(arg));
  }

  return arg;
}

function installTerminalConsoleSanitizer() {
  ['log', 'info', 'warn', 'error'].forEach((method) => {
    const original = console[method].bind(console);
    console[method] = (...args) => original(...args.map(sanitizeConsoleArg));
  });
}

installTerminalConsoleSanitizer();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const stableUserDataPath = path.join(app.getPath('appData'), 'physiocare');

// Keep packaged and dev builds on the same data directory so login and data stay consistent.
fs.mkdirSync(stableUserDataPath, { recursive: true });
app.setPath('userData', stableUserDataPath);

app.commandLine.appendSwitch('lang', 'fr-FR');
app.commandLine.appendSwitch('high-dpi-support', '1');
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.commandLine.appendSwitch('disable-pinch');

// ===== PREVENT EPIPE CRASHES =====
// When stdout/stderr pipe breaks (e.g. piped to head), silently ignore
process.stdout?.on('error', (err) => { if (err.code === 'EPIPE') process.exit(0); });
process.stderr?.on('error', (err) => { if (err.code === 'EPIPE') process.exit(0); });
process.on('uncaughtException', (err) => {
  if (err.code === 'EPIPE' || err.message?.includes('EPIPE')) return;
  console.error('Uncaught Exception:', err);
});

// ===== MULTI-INSTANCE AUTORISÃ‰E =====
// Permet de lancer plusieurs instances pour tester doctor/assistant simultanÃ©ment
// const gotTheLock = app.requestSingleInstanceLock();
// if (!gotTheLock) {
//   console.log('âš ï¸ Une instance de PhysioCare est dÃ©jÃ  en cours d\'exÃ©cution');
//   app.quit();
// }

let mainWindow = null;
let licenseWindow = null;
let setupWindow = null;
let loginWindow = null;
let shutdownCleanupStarted = false;

function performShutdownCleanup() {
  if (shutdownCleanupStarted) {
    return;
  }

  shutdownCleanupStarted = true;
  stopPublicBookingServer();
  closeDatabase();
}

// GÃ©rer la seconde instance (dÃ©sactivÃ© - multi-instance autorisÃ©e)
// app.on('second-instance', (event, commandLine, workingDirectory) => {
//   if (mainWindow) {
//     if (mainWindow.isMinimized()) mainWindow.restore();
//     mainWindow.focus();
//   } else if (loginWindow) {
//     if (loginWindow.isMinimized()) loginWindow.restore();
//     loginWindow.focus();
//   } else if (licenseWindow) {
//     if (licenseWindow.isMinimized()) licenseWindow.restore();
//     licenseWindow.focus();
//   }
// });

/**
 * CrÃ©e la fenÃªtre principale de l'application
 */
function createMainWindow() {
  // Ã‰viter la crÃ©ation multiple
  if (mainWindow) {
    mainWindow.focus();
    return;
  }

  const bounds = getResponsiveWindowBounds({
    width: 1600,
    height: 1000,
    minWidth: 1100,
    minHeight: 680,
    marginX: 48,
    marginY: 48
  });

  mainWindow = new BrowserWindow({
    ...bounds,
    title: 'MedCareSO',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png')
  });

  applyWindowPresentation(mainWindow, { maximizeOnShow: true });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * CrÃ©e la fenÃªtre d'activation de licence
 */
function createLicenseWindow() {
  const bounds = getResponsiveWindowBounds({
    width: 560,
    height: 720,
    minWidth: 480,
    minHeight: 560,
    marginX: 88,
    marginY: 88
  });

  licenseWindow = new BrowserWindow({
    ...bounds,
    resizable: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png')
  });

  applyWindowPresentation(licenseWindow);
  licenseWindow.loadFile(path.join(__dirname, '..', 'renderer', 'license.html'));
  
  licenseWindow.on('closed', () => {
    // Si l'utilisateur ferme la fenÃªtre sans valider, montrer la fenÃªtre login
    if (!mainWindow && !setupWindow) {
      if (loginWindow) {
        loginWindow.show();
      } else {
        app.quit();
      }
    }
    licenseWindow = null;
  });
}

/**
 * CrÃ©e la fenÃªtre de setup initial
 */
function createSetupWindow() {
  const bounds = getResponsiveWindowBounds({
    width: 760,
    height: 900,
    minWidth: 620,
    minHeight: 680,
    marginX: 88,
    marginY: 88
  });

  setupWindow = new BrowserWindow({
    ...bounds,
    resizable: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png')
  });

  applyWindowPresentation(setupWindow, { maximizeWhenTight: true });
  setupWindow.loadFile(path.join(__dirname, '..', 'renderer', 'setup.html'));
  
  setupWindow.on('closed', () => {
    if (!mainWindow && !loginWindow) {
      app.quit();
    }
    setupWindow = null;
  });
}

let clientConfigWindow = null;

/**
 * CrÃ©e la fenÃªtre de configuration client (packages)
 */
function createClientConfigWindow() {
  const bounds = getResponsiveWindowBounds({
    width: 1200,
    height: 900,
    minWidth: 880,
    minHeight: 680,
    marginX: 48,
    marginY: 48
  });

  clientConfigWindow = new BrowserWindow({
    ...bounds,
    resizable: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png')
  });

  applyWindowPresentation(clientConfigWindow, { maximizeOnShow: true });
  clientConfigWindow.loadFile(path.join(__dirname, '..', 'renderer', 'client-config.html'));
  
  clientConfigWindow.on('closed', () => {
    // Si l'utilisateur ferme la fenÃªtre sans valider, montrer la fenÃªtre login
    if (!mainWindow) {
      if (loginWindow) {
        loginWindow.show();
      } else {
        app.quit();
      }
    }
    clientConfigWindow = null;
  });
}

/**
 * CrÃ©e la fenÃªtre de login
 */
function createLoginWindow() {
  const bounds = getResponsiveWindowBounds({
    width: 1340,
    height: 980,
    minWidth: 980,
    minHeight: 760,
    marginX: 56,
    marginY: 40
  });

  loginWindow = new BrowserWindow({
    ...bounds,
    resizable: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png')
  });

  applyWindowPresentation(loginWindow, { maximizeWhenTight: true });
  loginWindow.loadFile(path.join(__dirname, '..', 'renderer', 'login.html'));
  
  loginWindow.on('closed', () => {
    if (!mainWindow) {
      app.quit();
    }
    loginWindow = null;
  });
}

/**
 * Initialise l'application
 */
async function initializeApp() {
  try {
    // Initialiser la base de donnÃ©es (crÃ©e l'admin par dÃ©faut + les licences systÃ¨me)
    await initializeDatabase();

    // NOUVELLE LOGIQUE:
    // 1. Toujours afficher l'Ã©cran de login d'abord
    // 2. L'admin peut activer la licence aprÃ¨s connexion
    // 3. Les autres utilisateurs ne peuvent pas se connecter si licence non activÃ©e

    const bookingServerResult = await initializePublicBookingServer();
    if (bookingServerResult?.success && bookingServerResult.data?.enabled) {
      console.log(`RDV web portal ready on ${bookingServerResult.data.localUrl}`);
    } else if (bookingServerResult?.error) {
      console.warn('RDV web portal unavailable:', bookingServerResult.error);
    }
    
    console.log('Login screen displayed');
    createLoginWindow();
    
    // AI/Ollama now starts only on demand to keep startup lighter.
    
  } catch (error) {
    console.error('Application initialization error:', error);
    dialog.showErrorBox('Erreur', 'Erreur lors de l\'initialisation de l\'application');
    app.quit();
  }
}

/**
 * Initialise les gestionnaires IPC
 */
function setupIPCHandlers() {
  // ========== HANDLERS CONFIG DB ==========
  setupDbConfigHandlers();
  
  // Handlers de licence
  ipcMain.handle('license:validate', (event, licenseKey) => {
    return validateLicense(licenseKey);
  });

  ipcMain.handle('license:activate', (event, licenseKey) => {
    return activateLicense(licenseKey);
  });

  ipcMain.handle('license:deactivate', (event, licenseKey) => {
    return deactivateLicense(licenseKey);
  });

  // AprÃ¨s activation rÃ©ussie de la licence
  ipcMain.handle('license:activated', async () => {
    // Aller directement Ã  l'Ã©cran de connexion (admin existe par dÃ©faut)
    console.log('License activated - showing login screen');
    
    // Show existing login window or create new one
    if (loginWindow) {
      loginWindow.show();
    } else {
      createLoginWindow();
    }

    if (licenseWindow) {
      licenseWindow.close();
    }

    return { success: true };
  });

  // Obtenir le statut de la licence
  ipcMain.handle('license:getStatus', () => {
    return getLicenseStatus();
  });

  // Handle logout - close main window and show login window
  ipcMain.handle('user:showLoginWindow', () => {
    console.log('Login screen displayed after logout');
    
    // Close main window if it exists
    if (mainWindow) {
      mainWindow.close();
      mainWindow = null;
    }
    
    // Create login window
    createLoginWindow();
    
    return { success: true };
  });

  // Afficher la fenÃªtre de licence (appelÃ© par login si super admin et licence non activÃ©e)
  ipcMain.handle('license:showLicenseWindow', () => {
    console.log('Opening license activation window');
    createLicenseWindow();
    // Don't close login window - just hide it so we can go back
    if (loginWindow) {
      loginWindow.hide();
    }
    return { success: true };
  });

  // Afficher la fenÃªtre de configuration client (appelÃ© par login si super admin et package non configurÃ©)
  ipcMain.handle('package:show-config-window', () => {
    console.log('Opening client configuration window');
    createClientConfigWindow();
    // Don't close login window - just hide it so we can go back
    if (loginWindow) {
      loginWindow.hide();
    }
    return { success: true };
  });

  // AprÃ¨s configuration initiale terminÃ©e
  ipcMain.handle('setup:completed', () => {
    console.log('setup:completed called - switching to login window');
    createLoginWindow();
    if (setupWindow) {
      console.log('Closing setup window');
      setupWindow.close();
    } else {
      console.log('Setup window was already null');
    }
  });

  // AprÃ¨s connexion rÃ©ussie
  ipcMain.handle('user:loginSuccess', (event, userData) => {
    console.log('Login successful - opening main application');
    console.log('User data received:', userData);

    if (!userData || !userData.id) {
      console.error('user:loginSuccess called without valid user data');
      return { success: false, error: 'INVALID_USER_DATA' };
    }
    
    // Store user data globally so other handlers can use it
    global.currentUser = userData;
    
    createMainWindow();
    
    if (mainWindow) {
      const sendUserData = () => {
        console.log('Sending user data to main window:', userData);
        mainWindow.webContents.send('user-data', userData);
      };

      if (mainWindow.webContents.isLoading()) {
        mainWindow.webContents.once('did-finish-load', sendUserData);
      } else {
        sendUserData();
      }
    }
    
    if (loginWindow) {
      loginWindow.close();
    }

    return { success: true };
  });

  // Handlers d'utilisateurs
  handleUserEvents();

  // Handlers de patients
  handlePatientEvents();
  
  // Handlers de consultations
  handleConsultationEvents();
  
  // Handlers de prescriptions
  handlePrescriptionEvents();
  
  // Handlers d'arrÃªts de travail
  handleSickLeaveEvents();
  
  // Handlers de rendez-vous
  handleAppointmentEvents();
  
  // Handlers de paiements
  handlePaymentEvents();
  
  // Handlers de paramÃ¨tres
  handleSettingsEvents();

  // Handlers de fichiers
  handleFileEvents();

  // Handlers de documents
  handleDocumentEvents();

  // Handlers PDF
  setupPDFHandlers();

  // Nouveaux handlers
  handleExpenseEvents();
  handleInventoryEvents();
  handleAnalysisEvents();
  handleDebtEvents();
  handleMedicationEvents();
  handleNotificationEvents();
  handleRehabilitationEvents();
  handleWaitingRoomEvents();
  handlePackageEvents();
  handleDentistEvents();
  handleSMSEvents();
  handleCloudSyncEvents();
  handlePrintEvents();
  handlePublicBookingEvents();
  
  // AI Handlers (Ollama)
  setupOllamaHandlers();

  // Handler to seed test data (for development/testing)
  ipcMain.handle('dev:seed-test-data', async () => {
    try {
      console.log('Seeding test data...');
      const result = seedTestData();
      return result;
    } catch (error) {
      console.error('Error seeding test data:', error);
      return { success: false, error: error.message };
    }
  });

  // Auto-seed demo data once (background) when database is still light
  ipcMain.handle('dev:ensure-demo-data', async () => {
    try {
      const markerFile = path.join(app.getPath('userData'), 'demo-seeded-v2.flag');
      const countRow = await queryOne('SELECT COUNT(*) as count FROM patients');
      const patientsCount = Number(countRow?.count || 0);

      if (patientsCount >= 80) {
        return { success: true, skipped: true, patients: patientsCount };
      }

      const seedResult = seedTestData();
      fs.writeFileSync(markerFile, String(new Date().toISOString()), 'utf8');
      return { success: true, seeded: true, result: seedResult };
    } catch (error) {
      console.error('Error ensuring demo data:', error);
      return { success: false, error: error.message };
    }
  });

  // Handler to clear all data (for development/testing)
  ipcMain.handle('dev:clear-all-data', async () => {
    try {
      console.log('Clearing all data...');
      const { clearAllData } = await import('./database.js');
      const result = clearAllData();
      return result;
    } catch (error) {
      console.error('Error clearing data:', error);
      return { success: false, error: error.message };
    }
  });

  // Handler pour ouvrir des fichiers
  ipcMain.handle('dialog:open', async (event, options) => {
    return dialog.showOpenDialog(mainWindow, options);
  });

  // Handler pour exporter PDF
  ipcMain.handle('file:save', async (event, { filename, content }) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: filename,
      filters: [
        { name: 'PDF', extensions: ['pdf'] },
        { name: 'Tous les fichiers', extensions: ['*'] }
      ]
    });
    
    if (!result.canceled) {
      fs.writeFileSync(result.filePath, content);
      return { success: true, path: result.filePath };
    }
    return { success: false };
  });

  // Handlers systÃ¨me pour fichiers
  ipcMain.handle('system:openFile', async (event, filePath) => {
    try {
      const { shell } = await import('electron');
      const openResult = await shell.openPath(filePath);
      if (openResult) {
        // Linux fallback when no default app is associated
        if (process.platform === 'linux') {
          const { spawn } = await import('child_process');
          spawn('xdg-open', [filePath], { detached: true, stdio: 'ignore' }).unref();
        } else {
          return { success: false, error: openResult };
        }
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('system:downloadFile', async (event, { filePath, fileName }) => {
    try {
      const { shell } = await import('electron');
      await shell.openPath(filePath);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('system:openExternal', async (event, url) => {
    try {
      const { shell } = await import('electron');
      await shell.openExternal(url);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('dashboard:getQuickStats', async () => {
    try {
      const isSQLite = getCurrentMode() === 'sqlite';
      const monthStartExpression = isSQLite
        ? "date('now', 'start of month')"
        : "DATE_FORMAT(CURDATE(), '%Y-%m-01')";
      const patientsRow = await queryOne('SELECT COUNT(*) as count FROM patients');
      const consultRow = await queryOne(
        `SELECT COUNT(*) as count
         FROM consultations
         WHERE DATE(consultationDate) >= ${monthStartExpression}`
      );
      const prescriptionRow = await queryOne(
        `SELECT COUNT(*) as count
         FROM prescriptions
         WHERE DATE(COALESCE(prescriptionDate, createdAt)) >= ${monthStartExpression}`
      );

      return {
        success: true,
        data: {
          patients: Number(patientsRow?.count || 0),
          consultationsMonth: Number(consultRow?.count || 0),
          prescriptionsMonth: Number(prescriptionRow?.count || 0)
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('statistics:getOverview', async () => {
    try {
      const [patientsRow, appointmentsRow, consultationsRow, prescriptionsRow, sickLeavesRow, revenueRow] = await Promise.all([
        queryOne('SELECT COUNT(*) as count FROM patients'),
        queryOne('SELECT COUNT(*) as count FROM appointments'),
        queryOne('SELECT COUNT(*) as count FROM consultations'),
        queryOne('SELECT COUNT(*) as count FROM prescriptions'),
        queryOne('SELECT COUNT(*) as count FROM sick_leaves'),
        queryOne('SELECT COALESCE(SUM(amount), 0) as total FROM payments')
      ]);

      return {
        success: true,
        data: {
          patients: Number(patientsRow?.count || 0),
          appointments: Number(appointmentsRow?.count || 0),
          consultations: Number(consultationsRow?.count || 0),
          prescriptions: Number(prescriptionsRow?.count || 0),
          sickLeaves: Number(sickLeavesRow?.count || 0),
          revenue: Number(revenueRow?.total || 0)
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('statistics:getTopLists', async () => {
    try {
      const [topConsultations, prescriptionRows] = await Promise.all([
        query(
          `SELECT patients.firstName, patients.lastName, COUNT(*) as count
           FROM consultations
           LEFT JOIN patients ON patients.id = consultations.patientId
           GROUP BY consultations.patientId, patients.firstName, patients.lastName
           ORDER BY count DESC
           LIMIT 10`
        ),
        query(
          `SELECT medications
           FROM prescriptions
           WHERE medications IS NOT NULL AND medications <> ''
           ORDER BY COALESCE(prescriptionDate, createdAt) DESC
           LIMIT 5000`
        )
      ]);

      const medicationMap = new Map();
      (prescriptionRows || []).forEach((row) => {
        try {
          const medications = JSON.parse(row.medications || '[]');
          if (!Array.isArray(medications)) {
            return;
          }

          medications.forEach((medication) => {
            const name = String(medication?.name || '').trim();
            if (!name) {
              return;
            }
            medicationMap.set(name, (medicationMap.get(name) || 0) + 1);
          });
        } catch (_) {
          // Ignore malformed prescription payloads.
        }
      });

      const topMedications = Array.from(medicationMap.entries())
        .sort((left, right) => right[1] - left[1])
        .slice(0, 10)
        .map(([name, count]) => ({ name, count }));

      return {
        success: true,
        data: {
          consultations: (topConsultations || []).map((item) => ({
            name: `${item.firstName || ''} ${item.lastName || ''}`.trim() || 'Patient',
            count: Number(item.count || 0)
          })),
          medications: topMedications
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

// Ã‰vÃ©nements Electron
app.on('ready', async () => {
  setupIPCHandlers();
  await initializeApp();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    performShutdownCleanup();
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createMainWindow();
  }
});

// Gestion de la sauvegarde automatique lors de la fermeture
app.on('before-quit', () => {
  performShutdownCleanup();
});
