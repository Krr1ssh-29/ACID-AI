/**
 * ACID AI — Non-Intrusive Notification System
 * Subtle toast notifications replacing disruptive alert() calls.
 * Errors and warnings stay visible until dismissed; info/success auto-dismiss gently.
 */

import { renderIcon } from '../icons.js';
import { escapeHtml } from '../utils.js';

const TYPE_ICONS = {
  success: 'checkCircle',
  error: 'alertTriangle',
  warning: 'alertTriangle',
  info: 'info',
};

export function showToast(message, type = 'info', options = {}) {
  if (typeof document === 'undefined') return null;
  const container = document.getElementById('toast-region');
  if (!container) return null;

  const duration =
    options.duration !== undefined
      ? options.duration
      : type === 'error' || type === 'warning'
        ? 0
        : 4500;

  const toast = document.createElement('div');
  toast.className = `toast-item is-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const iconName = TYPE_ICONS[type] || 'info';
  toast.innerHTML = `
    <span class="toast-icon" aria-hidden="true">${renderIcon(iconName, { className: 'icon icon-sm' })}</span>
    <span class="toast-message">${escapeHtml(message)}</span>
    <button type="button" class="toast-dismiss" aria-label="Dismiss notification">
      ${renderIcon('x', { className: 'icon icon-sm' })}
    </button>
  `;

  const dismiss = () => {
    if (toast.parentNode) {
      toast.parentNode.removeChild(toast);
    }
  };

  const closeBtn = toast.querySelector('.toast-dismiss');
  if (closeBtn) {
    closeBtn.addEventListener('click', dismiss);
  }

  container.appendChild(toast);

  if (duration > 0) {
    setTimeout(dismiss, duration);
  }

  return toast;
}
