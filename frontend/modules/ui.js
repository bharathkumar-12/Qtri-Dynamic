// Shared UI helpers to enforce consistent states and components.
// Keeps status banners, skeletons, empty states, and pills uniform across pages.

function setStatusBanner(message, tone = 'warning') {
  const banner = document.getElementById('status-banner');
  if (!banner) return;
  if (!message) {
    banner.style.display = 'none';
    banner.textContent = '';
    return;
  }
  banner.textContent = message;
  banner.className = `info-banner ${tone}`;
  banner.style.display = 'flex';
}

function showCardSkeletons(containerId, count = 6, extraClass = '') {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';
  Array.from({ length: count }).forEach(() => {
    const sk = document.createElement('div');
    sk.className = `card-skeleton card-surface ${extraClass}`.trim();
    sk.innerHTML = `
      <div class="shimmer thumb"></div>
      <div class="shimmer line"></div>
      <div class="shimmer line short"></div>
    `;
    container.appendChild(sk);
  });
}

function renderEmptyState(containerId, message) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = `<div class="empty-card">${message}</div>`;
}

function createPill(label, tone = 'accent', onClick = null) {
  const pill = document.createElement('div');
  pill.className = `pill pill-${tone}`.trim();
  if (onClick) {
    pill.style.cursor = 'pointer';
    pill.title = 'Click to remove';
    pill.addEventListener('click', onClick);
  }
  pill.textContent = label;
  return pill;
}

export { setStatusBanner, showCardSkeletons, renderEmptyState, createPill };
