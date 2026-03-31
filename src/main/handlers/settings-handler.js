/**
 * Gestionnaire IPC pour les paramètres
 */

import { ipcMain } from 'electron';
import { query, run, queryOne } from '../database-unified.js';
import { v4 as uuidv4 } from 'uuid';
import moment from 'moment';
import { BrowserWindow } from 'electron';
import { exec } from 'child_process';
import { syncPublicBookingServerWithSettings } from '../services/public-booking-service.js';

export function handleSettingsEvents() {
  // Récupérer les paramètres
  ipcMain.handle('settings:get', async () => {
    try {
      const settings = await queryOne('SELECT * FROM settings LIMIT 1');

      if (!settings) {
        return { success: true, data: {} };
      }

      return { success: true, data: settings };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des paramètres:', error);
      return { success: false, error: error.message };
    }
  });

  // Mettre à jour les paramètres
  ipcMain.handle('settings:update', async (event, settingsData) => {
    console.log('⚙️ settings:update called', settingsData);
    try {
      const now = moment().format('YYYY-MM-DD HH:mm:ss');
      const existingSettings = await queryOne('SELECT id FROM settings LIMIT 1');

      if (existingSettings) {
        // Mettre à jour
        console.log('⚙️ Updating existing settings');
        await run(
          `UPDATE settings 
           SET cabinetName = ?, cabinetAddress = ?, cabinetPhone = ?, cabinetEmail = ?,
               doctorName = ?, doctorRPPS = ?, doctorSpecialty = ?, preferredPrinter = ?, preferredScanner = ?, preferredThermalPrinter = ?,
               publicBookingEnabled = ?, publicBookingPort = ?, publicBookingPublicUrl = ?, publicBookingQrEnabled = ?, cabinetLogoDataUrl = ?, updatedAt = ?
           WHERE id = ?`,
          [
            settingsData.cabinetName,
            settingsData.cabinetAddress,
            settingsData.cabinetPhone,
            settingsData.cabinetEmail,
            settingsData.doctorName,
            settingsData.doctorRPPS,
            settingsData.doctorSpecialty,
            settingsData.preferredPrinter || null,
            settingsData.preferredScanner || null,
            settingsData.preferredThermalPrinter || null,
            settingsData.publicBookingEnabled ? 1 : 0,
            settingsData.publicBookingPort || 4580,
            settingsData.publicBookingPublicUrl || null,
            settingsData.publicBookingQrEnabled === false ? 0 : 1,
            settingsData.cabinetLogoDataUrl || null,
            now,
            existingSettings.id
          ]
        );
      } else {
        // Créer
        console.log('⚙️ Creating new settings');
        const id = uuidv4();
        await run(
          `INSERT INTO settings 
           (id, cabinetName, cabinetAddress, cabinetPhone, cabinetEmail, doctorName, doctorRPPS, doctorSpecialty,
            preferredPrinter, preferredScanner, preferredThermalPrinter, publicBookingEnabled, publicBookingPort,
            publicBookingPublicUrl, publicBookingQrEnabled, cabinetLogoDataUrl, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            settingsData.cabinetName,
            settingsData.cabinetAddress,
            settingsData.cabinetPhone,
            settingsData.cabinetEmail,
            settingsData.doctorName,
            settingsData.doctorRPPS,
            settingsData.doctorSpecialty,
            settingsData.preferredPrinter || null,
            settingsData.preferredScanner || null,
            settingsData.preferredThermalPrinter || null,
            settingsData.publicBookingEnabled ? 1 : 0,
            settingsData.publicBookingPort || 4580,
            settingsData.publicBookingPublicUrl || null,
            settingsData.publicBookingQrEnabled === false ? 0 : 1,
            settingsData.cabinetLogoDataUrl || null,
            now
          ]
        );
      }

      const bookingSyncResult = await syncPublicBookingServerWithSettings();
      console.log('✅ Settings saved successfully');
      return { success: true, warning: bookingSyncResult.success ? null : bookingSyncResult.error };
    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour des paramètres:', error);
      return { success: false, error: error.message };
    }
  });

  // Alias pour save (même comportement que update)
  ipcMain.handle('settings:save', async (event, settingsData) => {
    console.log('⚙️ settings:save called', settingsData);
    try {
      const now = moment().format('YYYY-MM-DD HH:mm:ss');
      const existingSettings = await queryOne('SELECT id FROM settings LIMIT 1');

      if (existingSettings) {
        // Mettre à jour
        console.log('⚙️ Updating existing settings (save)');
        await run(
          `UPDATE settings 
           SET cabinetName = ?, cabinetAddress = ?, cabinetPhone = ?, cabinetEmail = ?,
               doctorName = ?, doctorRPPS = ?, doctorSpecialty = ?, preferredPrinter = ?, preferredScanner = ?, preferredThermalPrinter = ?,
               publicBookingEnabled = ?, publicBookingPort = ?, publicBookingPublicUrl = ?, publicBookingQrEnabled = ?, cabinetLogoDataUrl = ?, updatedAt = ?
           WHERE id = ?`,
          [
            settingsData.cabinetName,
            settingsData.cabinetAddress,
            settingsData.cabinetPhone,
            settingsData.cabinetEmail,
            settingsData.doctorName,
            settingsData.doctorRPPS,
            settingsData.doctorSpecialty,
            settingsData.preferredPrinter || null,
            settingsData.preferredScanner || null,
            settingsData.preferredThermalPrinter || null,
            settingsData.publicBookingEnabled ? 1 : 0,
            settingsData.publicBookingPort || 4580,
            settingsData.publicBookingPublicUrl || null,
            settingsData.publicBookingQrEnabled === false ? 0 : 1,
            settingsData.cabinetLogoDataUrl || null,
            now,
            existingSettings.id
          ]
        );
      } else {
        // Créer
        console.log('⚙️ Creating new settings (save)');
        const id = uuidv4();
        await run(
          `INSERT INTO settings 
           (id, cabinetName, cabinetAddress, cabinetPhone, cabinetEmail, doctorName, doctorRPPS, doctorSpecialty,
            preferredPrinter, preferredScanner, preferredThermalPrinter, publicBookingEnabled, publicBookingPort,
            publicBookingPublicUrl, publicBookingQrEnabled, cabinetLogoDataUrl, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            settingsData.cabinetName,
            settingsData.cabinetAddress,
            settingsData.cabinetPhone,
            settingsData.cabinetEmail,
            settingsData.doctorName,
            settingsData.doctorRPPS,
            settingsData.doctorSpecialty,
            settingsData.preferredPrinter || null,
            settingsData.preferredScanner || null,
            settingsData.preferredThermalPrinter || null,
            settingsData.publicBookingEnabled ? 1 : 0,
            settingsData.publicBookingPort || 4580,
            settingsData.publicBookingPublicUrl || null,
            settingsData.publicBookingQrEnabled === false ? 0 : 1,
            settingsData.cabinetLogoDataUrl || null,
            now
          ]
        );
      }

      const bookingSyncResult = await syncPublicBookingServerWithSettings();
      console.log('✅ Settings saved successfully (save)');
      return { success: true, warning: bookingSyncResult.success ? null : bookingSyncResult.error };
    } catch (error) {
      console.error('❌ Erreur lors de la sauvegarde des paramètres:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('settings:listPrinters', async () => {
    try {
      const win = BrowserWindow.getAllWindows()[0];
      if (!win || !win.webContents) {
        return { success: true, data: [] };
      }
      const printers = await win.webContents.getPrintersAsync();
      return {
        success: true,
        data: (printers || []).map((p) => ({
          name: p.name,
          displayName: p.displayName || p.name,
          isDefault: !!p.isDefault,
          status: p.status || 0
        }))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('settings:listScanners', async () => {
    try {
      const scanners = await new Promise((resolve) => {
        exec('scanimage -L', { timeout: 8000 }, (error, stdout) => {
          if (error || !stdout) {
            resolve([]);
            return;
          }

          const parsed = stdout
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.startsWith('device `'))
            .map((line) => {
              const match = line.match(/^device `([^`]+)' is (.+)$/i);
              if (!match) return null;
              return {
                id: match[1],
                label: match[2] || match[1]
              };
            })
            .filter(Boolean);

          resolve(parsed);
        });
      });

      return { success: true, data: scanners };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}
