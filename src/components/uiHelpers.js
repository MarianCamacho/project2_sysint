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

export function linkifyText(value) {
  const text = String(value ?? '')
  const urlPattern = /https?:\/\/[^\s<>"']+/gi
  let html = ''
  let lastIndex = 0

  for (const match of text.matchAll(urlPattern)) {
    const rawUrl = match[0]
    const trailingPunctuation = rawUrl.match(/[.,!?;:)\]}]+$/)?.[0] || ''
    const url = rawUrl.slice(0, rawUrl.length - trailingPunctuation.length)
    if (!url) continue

    html += escapeHtml(text.slice(lastIndex, match.index))
    html += `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="text-elevora-purple underline break-all">${escapeHtml(url)}</a>`
    html += escapeHtml(trailingPunctuation)
    lastIndex = match.index + rawUrl.length
  }

  html += escapeHtml(text.slice(lastIndex))
  return `<span class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">${html}</span>`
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