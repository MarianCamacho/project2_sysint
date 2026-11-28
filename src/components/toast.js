let toastTimeout

export function toastTemplate() {
  return `
    <div class="toast" id="toast" role="status" aria-live="polite">
      <span class="toast-badge">✓</span>
      <span id="toastMessage">Welcome back!</span>
    </div>
  `
}

export function showToast(msg) {
  const toastEl = document.getElementById('toast')
  const toastMsgEl = document.getElementById('toastMessage')
  if (!toastEl || !toastMsgEl) return

  toastMsgEl.textContent = msg
  toastEl.classList.add('show')
  clearTimeout(toastTimeout)
  toastTimeout = setTimeout(() => toastEl.classList.remove('show'), 3200)
}