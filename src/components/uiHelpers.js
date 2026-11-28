import { showToast as showToastBanner } from './toast.js'

export function showToast(message) {
  showToastBanner(message)
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

export function openModal(modalId) {
  const modal = document.getElementById(modalId)
  if (!modal) return
  modal.classList.remove('opacity-0', 'pointer-events-none')
  const sheet = modal.querySelector('.modal-sheet')
  if (sheet) sheet.classList.remove('translate-y-full')
}

export function closeModal(modalId) {
  const modal = document.getElementById(modalId)
  if (!modal) return
  const sheet = modal.querySelector('.modal-sheet')
  if (sheet) sheet.classList.add('translate-y-full')
  setTimeout(() => {
    modal.classList.add('opacity-0', 'pointer-events-none')
  }, 220)
}

export function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId)
  if (!input) return
  const isHidden = input.type === 'password'
  input.type = isHidden ? 'text' : 'password'
  btn.querySelector('.eye-open')?.classList.toggle('hidden', isHidden)
  btn.querySelector('.eye-closed')?.classList.toggle('hidden', !isHidden)
}