/**
 * Module de gestion des handlers IPC pour la configuration de base de données
 */

import { ipcMain, app, BrowserWindow } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getResponsiveWindowBounds, applyWindowPresentation } from '../window-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let dbConfigWindow = null;

/**
 * Configuration par défaut
 */
const DEFAULT_CONFIG = {
  type: 'sqlite',
  mariadb: {
    host: 'localhost',
    port: 3306,
    user: 'physiocare_user',
    password: '',
    database: 'physiocare'
  }
};

/**
 * Chemin du fichier de configuration
 */
function getConfigPath() {
  return path.join(app.getPath('userData'), 'database-config.json');
}

/**
 * Charge la configuration de la base de données
 */
export function loadDatabaseConfig() {
  const configPath = getConfigPath();
  
  try {
    if (fs.existsSync(configPath)) {
      const configData = fs.readFileSync(configPath, 'utf-8');
      const config = JSON.parse(configData);
      return { ...DEFAULT_CONFIG, ...config };
    }
  } catch (error) {
    console.error('Erreur lors du chargement de la config DB:', error);
  }
  
  return DEFAULT_CONFIG;
}

/**
 * Sauvegarde la configuration de la base de données
 */
export function saveDatabaseConfig(config) {
  const configPath = getConfigPath();
  
  try {
    const merged = { ...DEFAULT_CONFIG, ...config };
    fs.writeFileSync(configPath, JSON.stringify(merged, null, 2), 'utf-8');
    console.log('✅ Configuration DB sauvegardée:', configPath);
    return true;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde de la config DB:', error);
    return false;
  }
}

/**
 * Crée la fenêtre de configuration DB
 */
export function createDbConfigWindow() {
  if (dbConfigWindow) {
    dbConfigWindow.focus();
    return dbConfigWindow;
  }

  const bounds = getResponsiveWindowBounds({
    width: 760,
    height: 900,
    minWidth: 600,
    minHeight: 680,
    marginX: 72,
    marginY: 72
  });

  dbConfigWindow = new BrowserWindow({
    ...bounds,
    resizable: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '..', '..', '..', 'assets', 'icon.png')
  });

  applyWindowPresentation(dbConfigWindow, { maximizeWhenTight: true });
  dbConfigWindow.loadFile(path.join(__dirname, '..', '..', 'renderer', 'db-config.html'));
  
  dbConfigWindow.on('closed', () => {
    dbConfigWindow = null;
  });

  return dbConfigWindow;
}

/**
 * Initialise les handlers IPC pour la configuration DB
 */
export function setupDbConfigHandlers() {
  // Obtenir la configuration actuelle
  ipcMain.handle('dbConfig:get', () => {
    return loadDatabaseConfig();
  });

  // Sauvegarder la configuration
  ipcMain.handle('dbConfig:save', (event, config) => {
    try {
      const success = saveDatabaseConfig(config);
      return { success };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Tester la connexion MariaDB
  ipcMain.handle('dbConfig:testConnection', async (event, config) => {
    try {
      // Dynamic import to avoid loading mysql2 if not needed
      const mysql = await import('mysql2/promise');

      const rawHost = (config.host || 'localhost').trim();
      const hostCandidates = [];
      const pushUnique = (host) => {
        if (host && !hostCandidates.includes(host)) hostCandidates.push(host);
      };

      pushUnique(rawHost);
      if (rawHost === 'localhost') {
        pushUnique('127.0.0.1');
      } else if (rawHost === '127.0.0.1') {
        pushUnique('localhost');
      } else {
        pushUnique('127.0.0.1');
        pushUnique('localhost');
      }

      const errors = [];
      for (const host of hostCandidates) {
        try {
          const connection = await mysql.createConnection({
            host,
            port: config.port,
            user: config.user,
            password: config.password,
            database: config.database,
            connectTimeout: 7000
          });

          await connection.ping();
          await connection.end();

          return {
            success: true,
            resolvedHost: host,
            warning: host !== rawHost
              ? `Connexion OK via ${host}. L'hôte configuré (${rawHost}) semble inaccessible.`
              : null
          };
        } catch (candidateError) {
          errors.push(`${host}: ${candidateError.code || 'UNKNOWN'} - ${candidateError.message}`);
        }
      }

      return {
        success: false,
        error: `Connexion MariaDB impossible (${errors.join(' | ')})`
      };
    } catch (error) {
      console.error('Test connexion MariaDB échoué:', error);
      return { 
        success: false, 
        error: error.message
      };
    }
  });

  // Redémarrer l'application
  ipcMain.handle('dbConfig:restart', () => {
    app.relaunch();
    app.exit(0);
  });

  // Fermer la fenêtre de configuration (annuler)
  ipcMain.handle('dbConfig:cancel', () => {
    if (dbConfigWindow) {
      dbConfigWindow.close();
    }
  });

  // Ouvrir la fenêtre de configuration DB
  ipcMain.handle('dbConfig:showWindow', () => {
    createDbConfigWindow();
    return { success: true };
  });
}

/**
 * Vérifie si on utilise MariaDB
 */
export function isMariaDBMode() {
  const config = loadDatabaseConfig();
  return config.type === 'mariadb';
}

/**
 * Récupère la configuration MariaDB
 */
export function getMariaDBConfig() {
  const config = loadDatabaseConfig();
  return config.mariadb || DEFAULT_CONFIG.mariadb;
}
