/**
 * Toast Notification System
 * Usage: showToast('success' | 'error' | 'warning' | 'info', title, message, durationMs)
 */

const TOAST_ICONS = {
  success: 'check-circle',
  error:   'x-circle',
  warning: 'alert-triangle',
  info:    'info',
};

function showToast(type = 'info', title = '', message = '', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
  const iconName = TOAST_ICONS[type] || 'info';

  const el = document.createElement('div');
  el.id = id;
  el.className = `toast toast-${type}`;
  el.innerHTML = `
    <svg class="toast-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      ${_getLucidePath(iconName)}
    </svg>
    <div class="toast-body">
      ${title ? `<p class="toast-title">${title}</p>` : ''}
      ${message ? `<p class="toast-msg">${message}</p>` : ''}
    </div>
    <button class="toast-close" onclick="dismissToast('${id}')" aria-label="Dismiss notification">
      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </button>
  `;

  container.appendChild(el);

  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

function dismissToast(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('toast-exit');
  setTimeout(() => el.remove(), 280);
}

// Inline SVG paths for common icons (no external dep needed)
function _getLucidePath(name) {
  const paths = {
    'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    'x-circle':     '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
    'alert-triangle':'<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    'info':         '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  };
  return paths[name] || paths['info'];
}

// Convenience shortcuts
const toastSuccess = (title, msg, d) => showToast('success', title, msg, d);
const toastError   = (title, msg, d) => showToast('error',   title, msg, d);
const toastWarning = (title, msg, d) => showToast('warning', title, msg, d);
const toastInfo    = (title, msg, d) => showToast('info',    title, msg, d);
