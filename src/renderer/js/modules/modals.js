// ========== MODALS ==========
const modalStack = [];
const MODAL_BASE_Z_INDEX = 1000;
const BACKDROP_BASE_Z_INDEX = 999;

function resetModalScrollPosition(modal) {
  if (!modal) return;

  const targets = [
    modal,
    modal.querySelector('.modal-content'),
    ...modal.querySelectorAll('.modal-body, form, .document-live-preview, textarea, .table-responsive, .table-container')
  ].filter(Boolean);

  const seen = new Set();
  targets.forEach((element) => {
    if (seen.has(element)) return;
    seen.add(element);

    element.scrollTop = 0;
    element.scrollLeft = 0;

    if (typeof element.scrollTo === 'function') {
      try {
        element.scrollTo(0, 0);
      } catch (_) {
        // Ignore scrollTo failures on unsupported elements.
      }
    }
  });
}

function syncModalStackLayers() {
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop) return;

  const activeModalIds = modalStack.filter((modalId) => document.getElementById(modalId)?.classList.contains('active'));
  const hasActiveModals = activeModalIds.length > 0;
  document.documentElement.classList.toggle('modal-open', hasActiveModals);
  document.body?.classList.toggle('modal-open', hasActiveModals);

  document.querySelectorAll('.modal').forEach((modal) => {
    modal.classList.remove('modal-underlay');
    modal.style.zIndex = '';
  });

  if (!hasActiveModals) {
    backdrop.classList.remove('active');
    backdrop.style.zIndex = '';
    return;
  }

  activeModalIds.forEach((modalId, index) => {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.style.zIndex = String(MODAL_BASE_Z_INDEX + (index * 2));
    if (index < activeModalIds.length - 1) {
      modal.classList.add('modal-underlay');
    }
  });

  backdrop.classList.add('active');
  backdrop.style.zIndex = String(BACKDROP_BASE_Z_INDEX + ((activeModalIds.length - 1) * 2));
}

function showModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;

  const existingIndex = modalStack.indexOf(modalId);
  if (existingIndex >= 0) {
    modalStack.splice(existingIndex, 1);
  }

  modalStack.push(modalId);
  modal.classList.add('active');
  syncModalStackLayers();
  resetModalScrollPosition(modal);
  if (typeof repairUiMojibake === 'function') {
    repairUiMojibake(modal);
  }

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      resetModalScrollPosition(modal);
      if (typeof repairUiMojibake === 'function') {
        repairUiMojibake(modal);
      }
    });
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;

  modal.classList.remove('active');
  modal.classList.remove('modal-underlay');
  modal.style.zIndex = '';

  const existingIndex = modalStack.indexOf(modalId);
  if (existingIndex >= 0) {
    modalStack.splice(existingIndex, 1);
  }
  
  // Remove minimized state if any
  const modalContent = modal.querySelector('.modal-content');
  if (modalContent) {
    modalContent.classList.remove('minimized');
  }

  resetModalScrollPosition(modal);

  syncModalStackLayers();
}

function minimizeModal(modalId) {
  const modal = document.getElementById(modalId);
  const modalContent = modal.querySelector('.modal-content');
  
  if (modalContent) {
    if (modalContent.classList.contains('minimized')) {
      // Restore
      modalContent.classList.remove('minimized');
    } else {
      // Minimize
      modalContent.classList.add('minimized');
    }
  }
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach(modal => {
    resetModalScrollPosition(modal);
    modal.classList.remove('active');
    modal.classList.remove('modal-underlay');
    modal.style.zIndex = '';
  });
  modalStack.length = 0;
  syncModalStackLayers();
}

// Export functions
window.showModal = showModal;
window.openModal = showModal; // Alias for compatibility
window.closeModal = closeModal;
window.minimizeModal = minimizeModal;
window.closeAllModals = closeAllModals;
