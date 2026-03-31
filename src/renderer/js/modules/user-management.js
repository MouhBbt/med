// ========== USER MANAGEMENT ==========

function toggleUserManagementPanel(forceOpen = null) {
  const body = document.getElementById('user-management-body');
  const button = document.getElementById('user-management-toggle-btn');
  if (!body) return;

  body.style.display = 'block';
  if (button) {
    button.style.display = 'none';
  }
  loadUsersList();
}

function refreshUsersList() {
  loadUsersList();
}

async function loadUsersList() {
  const tbody = document.getElementById('users-table-body');
  if (!tbody) return;

  try {
    const activeSpecialtyMeta = typeof getActivePracticeSpecialtyMeta === 'function'
      ? getActivePracticeSpecialtyMeta(window._packageConfig)
      : { doctorBadgeLabel: 'MÉDECIN', label: 'Médecin' };

    // Pass requesting user ID so backend knows if we're super admin
    const result = await window.api.user.getAll({ requestingUserId: currentUserId });
    if (!result.success) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #f44336; font-size: 16px;">Erreur de chargement</td></tr>';
      return;
    }

    let users = result.data || [];
    
    // If current user is doctor (not admin), only show assistants
    if (!currentUserIsAdmin && currentUserRole === 'doctor') {
      users = users.filter(u => u.role === 'assistant');
    }
    if (users.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #999; font-size: 16px;">Aucun utilisateur</td></tr>';
      return;
    }

    // Admin can manage all non-protected users.
    // Doctor/Dentist can manage assistant accounts only.
    const canDoctorManage = !currentUserIsAdmin && (currentUserRole === 'doctor' || currentUserRole === 'dentist');

    tbody.innerHTML = users.map(user => `
      <tr style="border-bottom: 1px solid #dee2e6; ${!user.isActive ? 'background: #fee;' : ''}">
        <td style="padding: 15px; font-size: 16px; font-weight: 600;">
          ${user.username}
          ${!user.isActive ? '<span style="background: #f44336; color: white; padding: 3px 8px; border-radius: 4px; font-size: 12px; margin-left: 8px;">DÉSACTIVÉ</span>' : ''}
        </td>
        <td style="padding: 15px; font-size: 15px; color: #666;">
          ${user.fullName || '<em style="color: #999;">Non renseigné</em>'}
        </td>
        <td style="padding: 15px; font-size: 15px;">
          ${user.isSuperAdmin 
            ? '<span style="background: #d32f2f; color: white; padding: 5px 12px; border-radius: 4px; font-size: 14px; font-weight: bold;">🔐 SUPER ADMIN</span>'
            : user.isAdmin 
              ? '<span style="background: #ff9800; color: white; padding: 5px 12px; border-radius: 4px; font-size: 14px; font-weight: bold;">👑 ADMIN</span>' 
              : user.role === 'assistant'
                ? '<span style="background: #9c27b0; color: white; padding: 5px 12px; border-radius: 4px; font-size: 14px;">🧑‍💼 ASSISTANT</span>'
                : user.role === 'dentist'
                  ? '<span style="background: #0ea5e9; color: white; padding: 5px 12px; border-radius: 4px; font-size: 14px;">🦷 DENTISTE</span>'
                  : `<span style="background: #2196F3; color: white; padding: 5px 12px; border-radius: 4px; font-size: 14px;">👨‍⚕️ ${activeSpecialtyMeta.doctorBadgeLabel || 'MÉDECIN'}</span>`}
        </td>
        <td style="padding: 15px; text-align: center;">
          ${(currentUserIsAdmin || canDoctorManage) ? `
            <div style="display: flex; gap: 8px; justify-content: center;">
              ${(!user.isAdmin && !user.isSuperAdmin && (currentUserIsAdmin || user.role === 'assistant')) ? `
                <button class="btn btn-sm btn-warning" onclick="toggleUserStatus('${user.id}')" style="padding: 8px 12px; font-size: 14px;">
                  ${user.isActive ? '🚫 Désactiver' : '✅ Activer'}
                </button>
                <button class="btn btn-sm btn-info" onclick="resetAssistantPassword('${user.id}', '${user.username}')" style="padding: 8px 12px; font-size: 14px;">
                  🔑 Changer MDP
                </button>
                <button class="btn btn-sm btn-danger" onclick="deleteUser('${user.id}')" style="padding: 8px 12px; font-size: 14px;">
                  🗑️ Supprimer
                </button>
              ` : '<span style="color: #999; font-size: 14px;">Protégé</span>'}
            </div>
          ` : '<span style="color: #999; font-size: 14px;">—</span>'}
        </td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error loading users:', error);
    tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #f44336; font-size: 16px;">Erreur de chargement</td></tr>';
  }
}

function showAddUserModal() {
  // Admins can add any user, doctors can only add assistants
  if (!currentUserIsAdmin && currentUserRole !== 'doctor' && currentUserRole !== 'dentist') {
    showNotification('❌ Seuls les administrateurs et médecins peuvent ajouter des utilisateurs', 'error');
    return;
  }
  
  // If doctor (non-admin), only show assistant option
  const roleSelect = document.getElementById('new-user-role');
  if (roleSelect) {
    if (!currentUserIsAdmin && (currentUserRole === 'doctor' || currentUserRole === 'dentist')) {
      // Doctor/dentist can only add assistants
      roleSelect.innerHTML = '<option value="assistant">🧑‍💼 Assistant(e) - Accueil et secrétariat</option>';
      roleSelect.disabled = true;
    } else {
      const activeSpecialtyMeta = typeof getActivePracticeSpecialtyMeta === 'function'
        ? getActivePracticeSpecialtyMeta(window._packageConfig)
        : { label: 'Médecin généraliste', key: 'general' };
      const mprEnabled = activeSpecialtyMeta.key === 'mpr';
      const doctorRoleLabel = activeSpecialtyMeta.label || 'Médecin généraliste';
      // Admin can add any role
      roleSelect.innerHTML = `
        <option value="doctor">👨‍⚕️ ${doctorRoleLabel} - Consultations et prescriptions</option>
        <option value="dentist">🦷 Dentiste - Soins dentaires et suivis</option>
        ${mprEnabled ? '<option value="kinesitherapeute">💆 Kinésithérapeute - Séances de rééducation</option>' : ''}
        ${mprEnabled ? '<option value="ergotherapeute">🖐️ Ergothérapeute - AVQ et aides techniques</option>' : ''}
        ${mprEnabled ? '<option value="orthophoniste">🗣️ Orthophoniste - Rééducation du langage</option>' : ''}
        <option value="assistant">🧑‍💼 Assistant(e) - Accueil et secrétariat</option>
      `;
      roleSelect.disabled = false;
    }
  }
  
  document.getElementById('add-user-form').reset();
  showModal('modal-add-user');
}

async function addUser(event) {
  event.preventDefault();

  // Check admin or doctor status
  if (!currentUserIsAdmin && currentUserRole !== 'doctor' && currentUserRole !== 'dentist') {
    showNotification('❌ Seuls les administrateurs et médecins peuvent ajouter des utilisateurs', 'error');
    return;
  }

  const username = document.getElementById('new-username').value.trim();
  const password = document.getElementById('new-user-password').value;
  const confirmPassword = document.getElementById('new-user-confirm-password').value;
  const fullName = document.getElementById('new-user-fullname').value.trim();
  const phone = document.getElementById('new-user-phone').value.trim();
  const roleSelect = document.getElementById('new-user-role');
  const role = roleSelect ? roleSelect.value : 'doctor';
  
  // Doctors can only add assistants
  if (!currentUserIsAdmin && (currentUserRole === 'doctor' || currentUserRole === 'dentist') && role !== 'assistant') {
    showNotification('❌ Les praticiens peuvent uniquement créer des comptes assistant(e)', 'error');
    return;
  }

  // Validation
  if (password !== confirmPassword) {
    showNotification('❌ Les mots de passe ne correspondent pas', 'error');
    return;
  }

  if (!password.length) {
    showNotification('❌ Le mot de passe ne peut pas être vide', 'error');
    return;
  }

  try {
    // Admin can create doctor or assistant accounts (isAdmin = false)
    const result = await window.api.user.add({
      username,
      password,
      fullName,
      phone,
      isAdmin: false, // Only super admin can create admins
      requestingUserId: currentUserId,
      role: role
    });

    if (result.success) {
      closeModal('modal-add-user');
      await loadUsersList();
      
      // Show credentials in alert with better formatting
      alert(`✅ COMPTE CRÉÉ AVEC SUCCÈS!\n\n` +
            `═══════════════════════════════\n` +
            `📋 IDENTIFIANTS DE CONNEXION\n` +
            `═══════════════════════════════\n\n` +
            `👤 Nom d'utilisateur: ${username}\n` +
            `🔑 Mot de passe: ${password}\n\n` +
            `═══════════════════════════════\n\n` +
            `⚠️ IMPORTANT:\n` +
            `• Notez ces identifiants\n` +
            `• Transmettez-les au docteur de manière sécurisée\n` +
            `• Le docteur peut changer son mot de passe dans Paramètres\n\n` +
            `═══════════════════════════════`);
      
      showNotification('✅ Compte créé avec succès', 'success');
    } else {
      showNotification('❌ Erreur: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('Error adding user:', error);
    showNotification('❌ Erreur lors de la création', 'error');
  }
}

async function deleteUser(userId) {
  // Admin can delete; doctor/dentist can delete assistants only (enforced backend)
  if (!currentUserIsAdmin && currentUserRole !== 'doctor' && currentUserRole !== 'dentist') {
    showNotification('❌ Accès refusé: suppression non autorisée', 'error');
    return;
  }

  if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) return;

  try {
    const result = await window.api.user.delete({ userId, requestingUserId: currentUserId });
    if (result.success) {
      showNotification('✅ Utilisateur supprimé', 'success');
      await loadUsersList();
    } else {
      showNotification('❌ Erreur: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('Error deleting user:', error);
    showNotification('❌ Erreur lors de la suppression', 'error');
  }
}

async function toggleUserStatus(userId) {
  // Admin can toggle all non-protected; doctor/dentist can toggle assistants only (enforced backend)
  if (!currentUserIsAdmin && currentUserRole !== 'doctor' && currentUserRole !== 'dentist') {
    showNotification('❌ Accès refusé: modification non autorisée', 'error');
    return;
  }

  try {
    const result = await window.api.user.toggleActive({ userId, requestingUserId: currentUserId });
    if (result.success) {
      showNotification('✅ Statut modifié', 'success');
      await loadUsersList();
    } else {
      showNotification('❌ Erreur: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('Error toggling user status:', error);
    showNotification('❌ Erreur', 'error');
  }
}

function generateTemporaryPassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function resetAssistantPassword(userId, username) {
  if (!currentUserIsAdmin && currentUserRole !== 'doctor' && currentUserRole !== 'dentist') {
    showNotification('❌ Accès refusé: réinitialisation non autorisée', 'error');
    return;
  }

  const confirmed = confirm(`Changer le mot de passe du compte ${username} ?\n\nAucun ancien mot de passe n'est requis.`);
  if (!confirmed) return;

  const suggested = generateTemporaryPassword(10);
  const enteredPassword = prompt(`Nouveau mot de passe pour ${username} :`, suggested);
  if (enteredPassword === null) return;

  const newPassword = String(enteredPassword).trim();
  if (!newPassword.length) {
    showNotification('❌ Le mot de passe ne peut pas être vide', 'error');
    return;
  }

  try {
    const result = await window.api.user.managerResetPassword({
      userId,
      requestingUserId: currentUserId,
      newPassword
    });

    if (result.success) {
      alert(`✅ Mot de passe changé\n\n👤 Utilisateur: ${username}\n🔑 Nouveau mot de passe: ${newPassword}\n\n⚠️ Communiquez ce mot de passe à l’utilisateur en privé.`);
      showNotification('✅ Mot de passe utilisateur modifié', 'success');
    } else {
      showNotification('❌ Erreur: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('Error resetting assistant password:', error);
    showNotification('❌ Erreur lors de la réinitialisation', 'error');
  }
}

async function changePassword(event) {
  event.preventDefault();

  const currentPassword = document.getElementById('current-password').value;
  const newPassword = document.getElementById('new-password').value;
  const confirmPassword = document.getElementById('confirm-password').value;

  // Validation
  if (newPassword !== confirmPassword) {
    showNotification('❌ Les mots de passe ne correspondent pas', 'error');
    return;
  }

  if (!newPassword.length) {
    showNotification('❌ Le nouveau mot de passe ne peut pas être vide', 'error');
    return;
  }

  if (!currentUserId) {
    showNotification('❌ Erreur: utilisateur non identifié', 'error');
    return;
  }

  try {
    const result = await window.api.user.changePassword({
      userId: currentUserId,
      currentPassword,
      newPassword
    });

    if (result.success) {
      showNotification('✅ Mot de passe modifié avec succès', 'success');
      document.getElementById('change-password-form').reset();
    } else {
      showNotification('❌ Erreur: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('Error changing password:', error);
    showNotification('❌ Erreur lors du changement de mot de passe', 'error');
  }
}

// Printing Functions

async function printPrescription(id) {
  try {
    const result = await window.api.prescription.getById(id);
    if (!result.success) {
      showNotification('Erreur lors de la récupération de l\'ordonnance', 'error');
      return;
    }

    const prescription = result.data;
    const patientResult = await window.api.patient.getById(prescription.patientId);
    const patient = patientResult.data;
    
    const settingsResult = await window.api.settings.get();
    const settings = settingsResult.data || {};

    const medications = JSON.parse(prescription.medications || '[]');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Ordonnance - ${patient.lastName} ${patient.firstName}</title>
        <style>
          body { font-family: 'Arial', sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; }
          .header { text-align: center; margin-bottom: 50px; border-bottom: 2px solid #333; padding-bottom: 20px; }
          .doctor-info { float: left; text-align: left; }
          .cabinet-info { float: right; text-align: right; }
          .clearfix::after { content: ""; clear: both; display: table; }
          .title { text-align: center; font-size: 24px; font-weight: bold; margin: 40px 0; text-transform: uppercase; }
          .patient-info { margin-bottom: 40px; font-size: 16px; }
          .medication-list { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
          .medication-item { margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px dashed #ccc; display: flex; gap: 15px; flex-wrap: wrap; }
          .med-name { font-weight: bold; font-size: 18px; }
          .med-duration { float: right; }
          .footer { margin-top: 100px; text-align: center; font-size: 12px; color: #666; border-top: 1px solid #ccc; padding-top: 20px; }
          .signature { margin-top: 50px; text-align: right; padding-right: 50px; }
        </style>
      </head>
      <body>
        <div class="header clearfix">
          <div class="doctor-info">
            <strong>Dr. ${settings.doctorName || 'Nom du Docteur'}</strong><br>
            ${settings.doctorSpecialty || 'Médecine Générale'}<br>
            N° Ordre / SSN: ${settings.doctorRPPS || ''}
          </div>
          <div class="cabinet-info">
            <strong>${settings.cabinetName || 'Cabinet Médical'}</strong><br>
            ${settings.cabinetAddress || ''}<br>
            ${settings.cabinetPhone || ''}<br>
            ${settings.cabinetEmail || ''}
          </div>
        </div>

        <div class="patient-info">
          <div style="float: right;">Le ${new Date(prescription.date).toLocaleDateString('fr-FR')}</div>
          <strong>Patient:</strong> ${patient.lastName} ${patient.firstName}<br>
          <strong>Âge:</strong> ${patient.dateOfBirth ? (new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()) + ' ans' : ''}
        </div>

        <div class="title">ORDONNANCE</div>

        <div class="content">
          ${medications.map(med => `
            <div class="medication-item">
              <span class="med-name">🔹 ${med.name}</span>
              <span class="med-duration">Prise: ${med.intake || '-'}</span>
              <span class="med-duration">Durée: ${med.duration || '-'}</span>
              <span class="med-duration">Boîtes: ${med.boxes || '-'}</span>
            </div>
          `).join('')}
        </div>

        ${prescription.notes ? `<div style="margin-top: 30px;"><strong>Notes:</strong><br>${prescription.notes}</div>` : ''}

        <div class="signature">
          <p>Signature / Cachet</p>
        </div>

        <div class="footer">
          ${settings.cabinetName} - ${settings.cabinetAddress} - Tel: ${settings.cabinetPhone}
        </div>

        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `;

    // Open in a new window to print
    const printWindow = window.open('', '_blank', 'width=900,height=800');
    printWindow.document.write(htmlContent);
    printWindow.document.close();

  } catch (error) {
    console.error('Error printing prescription:', error);
    showNotification('Erreur lors de l\'impression', 'error');
  }
}

function printConsultation(id) { showNotification('Impression non implémentée', 'info'); }
function printSickLeave(id) { showNotification('Impression non implémentée', 'info'); }
function printAppointment(id) { showNotification('Impression non implémentée', 'info'); }

window.toggleUserManagementPanel = toggleUserManagementPanel;
window.refreshUsersList = refreshUsersList;
