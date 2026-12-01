/**
 * ACID AI — Shared Client Utilities
 */

import { fetchReportPdfBlob } from './api.js';
import { showToast } from './components/toast.js';

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Safely format candidate or affected file lists without [object Object] leaks.
 */
export function formatFileList(files) {
  if (!files) return 'None';
  if (typeof files === 'string') {
    const s = files.trim();
    return s || 'None';
  }
  if (typeof files === 'object' && !Array.isArray(files)) {
    const p = files.path || files.name || files.target_path || files.file_path;
    if (p) return String(p).trim();
    const keys = Object.keys(files);
    if (keys.length > 0 && !keys.includes('0')) return keys.join(', ');
    return 'None';
  }
  if (Array.isArray(files)) {
    if (files.length === 0) return 'None';
    const formatted = files
      .map((f) => {
        if (!f) return '';
        if (typeof f === 'string') return f.trim();
        if (typeof f === 'object') {
          return f.path || f.name || f.target_path || f.file_path || '';
        }
        return String(f);
      })
      .filter(Boolean);
    return formatted.length > 0 ? formatted.join(', ') : 'None';
  }
  return String(files);
}

export function setInlineFeedback(el, state, message) {
  if (!el) return;
  el.className = 'inline-feedback';
  if (!message) {
    el.textContent = '';
    el.hidden = true;
    return;
  }
  el.hidden = false;
  if (state) {
    el.classList.add(`is-${state}`);
  }
  el.textContent = message;
}

export function downloadFile(filename, text, mimeType) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadReportPdf(runId, buttonElement, feedbackElement = null) {
  if (!runId) return false;
  const originalHtml = buttonElement ? buttonElement.innerHTML : '';
  if (buttonElement) {
    buttonElement.disabled = true;
    buttonElement.setAttribute('aria-busy', 'true');
    buttonElement.textContent = 'Generating PDF...';
  }
  if (feedbackElement) {
    setInlineFeedback(feedbackElement, 'info', `Preparing acid-ai-report-${runId}.pdf...`);
  }

  try {
    const blob = await fetchReportPdfBlob(runId);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acid-ai-report-${runId}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    const successMsg = `Downloaded acid-ai-report-${runId}.pdf`;
    if (feedbackElement) {
      setInlineFeedback(feedbackElement, 'success', successMsg);
    }
    showToast(successMsg, 'success');
    return true;
  } catch (e) {
    const errMsg = `Failed to download PDF report: ${e.message}`;
    if (feedbackElement) {
      setInlineFeedback(feedbackElement, 'error', errMsg);
    }
    showToast(errMsg, 'error');
    return false;
  } finally {
    if (buttonElement) {
      buttonElement.disabled = false;
      buttonElement.removeAttribute('aria-busy');
      buttonElement.innerHTML = originalHtml;
    }
  }
}

export function classifyClientError(e) {
  const msg = e && e.message ? String(e.message).toLowerCase() : '';
  const isNetworkErr =
    (e instanceof TypeError &&
      (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to fetch'))) ||
    (typeof navigator !== 'undefined' && !navigator.onLine);
  return {
    isNetworkErr,
    category: isNetworkErr
      ? 'Execution Network Error'
      : e?.name
        ? `Client Error (${e.name})`
        : 'Execution Error',
    detailMsg: e?.message || 'An unexpected error occurred.',
  };
}
