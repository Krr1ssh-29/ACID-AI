/**
 * ACID AI — Top Navigation Component
 * Renders Docker connectivity, Gemini API availability, and accessible Reset confirmation dialog.
 */

import { fetchSystemStatus, resetHistory } from '../api.js';
import { appState } from '../state.js';
import { escapeHtml } from '../utils.js';
import { showToast } from './toast.js';

export function initHeader({ onHistoryReload, onEngineStatusSync }) {
  const dockerStatusPill = document.getElementById('docker-status-pill');
  const geminiStatusPill = document.getElementById('gemini-status-pill');
  const resetBtn = document.getElementById('btn-reset');
  const confirmDialog = document.getElementById('modal-confirm-reset');
  const confirmCancelBtn = document.getElementById('btn-reset-cancel');
  const confirmAcceptBtn = document.getElementById('btn-reset-confirm');

  async function performReset() {
    if (resetBtn) {
      resetBtn.disabled = true;
      resetBtn.setAttribute('aria-busy', 'true');
    }
    try {
      await resetHistory();
      if (onHistoryReload) {
        await onHistoryReload();
      }
      showToast('Session run history cleared.', 'success');
    } catch (e) {
      console.error('Failed to reset history:', e);
      showToast(`Failed to reset history: ${e.message}`, 'error');
    } finally {
      if (resetBtn) {
        resetBtn.disabled = false;
        resetBtn.removeAttribute('aria-busy');
      }
    }
  }

  async function loadSystemStatus() {
    try {
      const data = await fetchSystemStatus();
      appState.systemStatus = data;

      if (dockerStatusPill) {
        if (data.docker_available) {
          dockerStatusPill.innerHTML =
            '<span class="status-dot active" aria-hidden="true"></span><span>Docker: Online</span>';
          dockerStatusPill.title = 'Docker sandbox available';
        } else {
          dockerStatusPill.innerHTML =
            '<span class="status-dot offline" aria-hidden="true"></span><span>Docker: Offline</span>';
          dockerStatusPill.title = data.docker_reason
            ? `Host protected: ${data.docker_reason}`
            : 'Docker unavailable (Host Protected)';
        }
      }

      if (geminiStatusPill) {
        if (data.has_gemini_key) {
          const model = escapeHtml(data.gemini_model || 'gemini');
          geminiStatusPill.innerHTML = `<span class="status-dot active" aria-hidden="true"></span><span>Gemini: Ready (${model})</span>`;
          geminiStatusPill.title = `Gemini API configured (${data.gemini_model || 'default'})`;
        } else {
          geminiStatusPill.innerHTML =
            '<span class="status-dot offline" aria-hidden="true"></span><span>Gemini: Unavailable</span>';
          geminiStatusPill.title = 'GEMINI_API_KEY not configured (Offline Mock available)';
        }
      }

      if (onEngineStatusSync) {
        onEngineStatusSync();
      }
    } catch (e) {
      console.error('Failed to load system status:', e);
    }
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      if (appState.historyCount > 0 && confirmDialog && typeof confirmDialog.showModal === 'function') {
        confirmDialog.showModal();
        return;
      }
      await performReset();
    });
  }

  if (confirmCancelBtn && confirmDialog) {
    confirmCancelBtn.addEventListener('click', () => {
      if (typeof confirmDialog.close === 'function' && confirmDialog.open) {
        confirmDialog.close();
      }
    });
  }

  if (confirmAcceptBtn && confirmDialog) {
    confirmAcceptBtn.addEventListener('click', async () => {
      if (typeof confirmDialog.close === 'function' && confirmDialog.open) {
        confirmDialog.close();
      }
      await performReset();
    });
  }

  return { loadSystemStatus };
}
