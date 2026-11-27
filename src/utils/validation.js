import { icons } from './icons.js'

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function setFieldError(inputId, errorId, hasError) {
  const input = document.getElementById(inputId)
  const err = document.getElementById(errorId)
  if (input) input.classList.toggle('error', hasError)
  if (err) err.classList.toggle('visible', hasError)
  return !hasError
}

export function initPasswordToggles() {
  document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePass)
      const isHidden = input.type === 'password'
      input.type = isHidden ? 'text' : 'password'
      btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password')
      btn.innerHTML = isHidden ? icons.eyeClosed : icons.eyeOpen
    })
  })
}