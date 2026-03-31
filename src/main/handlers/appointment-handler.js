/**
 * Gestionnaire IPC pour les rendez-vous
 */

import { ipcMain } from 'electron';
import { query, run, queryOne } from '../database-unified.js';
import { v4 as uuidv4 } from 'uuid';
import moment from 'moment';
import { sendAppointmentCreatedSMS } from './sms-handler.js';

// Helper pour convertir les valeurs vides en null (MariaDB compatibility)
const toNullIfEmpty = (val) => (val === '' || val === undefined) ? null : val;
const buildPatientName = (firstName, lastName) => `${firstName || ''} ${lastName || ''}`.trim();

async function getAppointmentDailyTicketNumber(appointment) {
  if (!appointment?.appointmentDateTime) return 0;

  const rows = await query(
    `SELECT id
     FROM appointments
     WHERE DATE(appointmentDateTime) = DATE(?)
     ORDER BY appointmentDateTime ASC, createdAt ASC, id ASC`,
    [appointment.appointmentDateTime]
  );

  const index = (rows || []).findIndex((row) => row.id === appointment.id);
  return index >= 0 ? index : 0;
}

async function getAppointmentDetailsById(id) {
  const appointment = await queryOne(
    `SELECT a.*,
     DATE(a.appointmentDateTime) as date,
     SUBSTR(TIME(a.appointmentDateTime), 1, 5) as time,
     a.appointmentType as type,
     p.firstName, p.lastName, p.phone, p.email, p.dateOfBirth
     FROM appointments a
     JOIN patients p ON a.patientId = p.id
     WHERE a.id = ?`,
    [id]
  );

  if (!appointment) return null;

  return {
    ...appointment,
    patientName: buildPatientName(appointment.firstName, appointment.lastName),
    dailyTicketNumber: await getAppointmentDailyTicketNumber(appointment)
  };
}

export function handleAppointmentEvents() {
  // Vérifier les conflits de rendez-vous
  ipcMain.handle('appointment:checkConflict', async (event, date, time, excludeId = null) => {
    try {
      const appointmentDateTime = `${date} ${time}`;
      let conflictQuery = `
        SELECT a.*, p.firstName, p.lastName
        FROM appointments a
        JOIN patients p ON a.patientId = p.id
        WHERE a.appointmentDateTime = ? AND a.status != 'cancelled'
      `;
      const params = [appointmentDateTime];
      
      if (excludeId) {
        conflictQuery += ' AND a.id != ?';
        params.push(excludeId);
      }
      
      const conflicts = await query(conflictQuery, params);
      const mappedConflicts = (conflicts || []).map((item) => ({
        ...item,
        patientName: buildPatientName(item.firstName, item.lastName)
      }));
      
      return { 
        success: true, 
        hasConflict: mappedConflicts.length > 0,
        conflicts: mappedConflicts
      };
    } catch (error) {
      console.error('❌ Erreur lors de la vérification des conflits:', error);
      return { success: false, error: error.message };
    }
  });

  // Créer un rendez-vous
  ipcMain.handle('appointment:create', async (event, appointmentData) => {
    try {
      const id = uuidv4();
      const now = moment().format('YYYY-MM-DD HH:mm:ss');
      const appointmentDateTime = `${appointmentData.date} ${appointmentData.time}`;
      
      // Vérifier les conflits avant de créer
      const existingAppointment = await queryOne(
        `SELECT id FROM appointments 
         WHERE appointmentDateTime = ? AND status != 'cancelled'`,
        [appointmentDateTime]
      );
      
      if (existingAppointment && !appointmentData.forceCreate) {
        return { 
          success: false, 
          error: 'Un rendez-vous existe déjà à cette date et heure',
          conflictType: 'duplicate'
        };
      }
      
      await run(
        `INSERT INTO appointments 
         (id, patientId, appointmentDateTime, appointmentType, reason, status, notes, bookingSource, bookingCode, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          appointmentData.patientId,
          appointmentDateTime,
          appointmentData.type || 'Consultation',
          toNullIfEmpty(appointmentData.reason),
          appointmentData.status || 'scheduled',
          toNullIfEmpty(appointmentData.notes),
          appointmentData.source || 'manual',
          appointmentData.bookingCode || null,
          now,
          now
        ]
      );

      const createdAppointment = await getAppointmentDetailsById(id);
      let smsResult = { success: false, skipped: true, reason: 'Rendez-vous cree sans details complementaires' };

      if (createdAppointment) {
        try {
          smsResult = await sendAppointmentCreatedSMS(createdAppointment);
        } catch (smsError) {
          console.error('⚠️ Erreur SMS creation RDV:', smsError);
          smsResult = { success: false, skipped: false, error: smsError.message };
        }
      }

      return {
        success: true,
        id,
        data: createdAppointment,
        smsResult
      };
    } catch (error) {
      console.error('❌ Erreur lors de la création du rendez-vous:', error);
      return { success: false, error: error.message };
    }
  });

  // Récupérer les rendez-vous d'un patient
  ipcMain.handle('appointment:getByPatient', async (event, patientId) => {
    try {
      const appointments = await query(
        `SELECT a.*,
         DATE(a.appointmentDateTime) as date,
         SUBSTR(TIME(a.appointmentDateTime), 1, 5) as time,
         a.appointmentType as type,
         p.firstName, p.lastName, p.phone, p.email
         FROM appointments a
         JOIN patients p ON a.patientId = p.id
         WHERE a.patientId = ?
         ORDER BY a.appointmentDateTime DESC`,
        [patientId]
      );

      return {
        success: true,
        data: (appointments || []).map((appointment) => ({
          ...appointment,
          patientName: buildPatientName(appointment.firstName, appointment.lastName)
        }))
      };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des rendez-vous:', error);
      return { success: false, error: error.message };
    }
  });

  // Récupérer les rendez-vous d'aujourd'hui
  ipcMain.handle('appointment:getToday', async (event) => {
    try {
      const today = moment().format('YYYY-MM-DD');
      const appointments = await query(
        `SELECT a.*, 
         DATE(a.appointmentDateTime) as date, 
         SUBSTR(TIME(a.appointmentDateTime), 1, 5) as time, 
         a.appointmentType as type, p.firstName, p.lastName, p.phone, p.email
         FROM appointments a
         JOIN patients p ON a.patientId = p.id
         WHERE DATE(a.appointmentDateTime) = ?
         ORDER BY a.appointmentDateTime ASC`,
        [today]
      );

      return {
        success: true,
        data: (appointments || []).map((appointment) => ({
          ...appointment,
          patientName: buildPatientName(appointment.firstName, appointment.lastName)
        }))
      };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des rendez-vous du jour:', error);
      return { success: false, error: error.message };
    }
  });

  // Récupérer un rendez-vous par ID
  ipcMain.handle('appointment:getById', async (event, id) => {
    try {
      const appointment = await getAppointmentDetailsById(id);

      if (!appointment) {
        return { success: false, error: 'Rendez-vous non trouvé' };
      }

      return { success: true, data: appointment };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération du rendez-vous:', error);
      return { success: false, error: error.message };
    }
  });

  // Récupérer tous les rendez-vous (pour le calendrier global par exemple)
  ipcMain.handle('appointment:getAll', async (event) => {
    try {
      const appointments = await query(
        `SELECT a.*, 
         DATE(a.appointmentDateTime) as date, 
         SUBSTR(TIME(a.appointmentDateTime), 1, 5) as time, 
         a.appointmentType as type, p.firstName, p.lastName, p.phone, p.email
         FROM appointments a
         JOIN patients p ON a.patientId = p.id
         ORDER BY a.appointmentDateTime DESC`
      );

      return {
        success: true,
        data: (appointments || []).map((appointment) => ({
          ...appointment,
          patientName: buildPatientName(appointment.firstName, appointment.lastName)
        }))
      };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération de tous les rendez-vous:', error);
      return { success: false, error: error.message };
    }
  });

  // Récupérer les rendez-vous par plage de dates (pour le calendrier)
  ipcMain.handle('appointment:getByDateRange', async (event, startDate, endDate) => {
    try {
      console.log('📅 getByDateRange called:', startDate, 'to', endDate);
      const appointments = await query(
        `SELECT a.*, 
         DATE(a.appointmentDateTime) as date, 
         SUBSTR(TIME(a.appointmentDateTime), 1, 5) as time, 
         a.appointmentType as type, p.firstName, p.lastName, p.phone, p.email
         FROM appointments a
         JOIN patients p ON a.patientId = p.id
         WHERE DATE(a.appointmentDateTime) BETWEEN DATE(?) AND DATE(?)
         ORDER BY a.appointmentDateTime ASC`,
        [startDate, endDate]
      );

      const data = (appointments || []).map((appointment) => ({
        ...appointment,
        patientName: buildPatientName(appointment.firstName, appointment.lastName)
      }));

      console.log('📅 Found appointments:', data?.length || 0, data);
      return { success: true, data };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des rendez-vous par plage de dates:', error);
      return { success: false, error: error.message };
    }
  });

  // Mettre à jour un rendez-vous
  ipcMain.handle('appointment:update', async (event, id, data) => {
    try {
      const appointmentDateTime = `${data.date} ${data.time}`;
      await run(
        `UPDATE appointments 
         SET appointmentDateTime = ?, reason = ?, status = ?, notes = ?, bookingSource = ?, updatedAt = ?
         WHERE id = ?`,
        [
          appointmentDateTime,
          toNullIfEmpty(data.reason),
          data.status,
          toNullIfEmpty(data.notes),
          data.source || 'manual',
          moment().format('YYYY-MM-DD HH:mm:ss'),
          id
        ]
      );
      return { success: true };
    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour du rendez-vous:', error);
      return { success: false, error: error.message };
    }
  });

  // Supprimer un rendez-vous
  ipcMain.handle('appointment:delete', async (event, id) => {
    try {
      await run('DELETE FROM appointments WHERE id = ?', [id]);
      return { success: true };
    } catch (error) {
      console.error('❌ Erreur lors de la suppression du rendez-vous:', error);
      return { success: false, error: error.message };
    }
  });
}
