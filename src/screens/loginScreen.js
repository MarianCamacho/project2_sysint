import { icons } from '../utils/icons.js'
import { isValidEmail, setFieldError } from '../utils/validation.js'
import { setUserFromAuth } from '../utils/store.js'
import { showToast } from '../components/toast.js'
import { openSheet, closeSheet } from '../components/modalSheet.js'
import { signInWithEmail, sendPasswordReset, saveNewPassword, getAuthErrorMessage } from '../services/auth.js'

export function loginScreenTemplate() {
  return `
    <section class="screen auth-screen" id="screen-login" aria-label="Elevora Login Screen">
      <div class="status-bar-mock">
        <span>9:41</span>
        <div class="dynamic-island"></div>
        <span>5G 100%</span>
      </div>

      <div class="auth-scroll">
        <header class="brand-header">
          <div class="brand-row">
            <div class="brand-logo-badge">
              <img src="/logo.svg" alt="Elevora Logo" />
            </div>
            <span class="brand-wordmark">ELEVORA</span>
          </div>
          <h2 class="auth-heading">Welcome Back, Iskolar!</h2>
          <p class="auth-subtext">Continue your learning journey with Elevora.</p>
        </header>

        <form class="auth-form" id="loginForm" novalidate>
          <div class="field-group">
            <label class="field-label" for="loginEmail">Email Address</label>
            <div class="input-wrap">
              ${icons.mail}
              <input class="field-input" type="email" id="loginEmail" placeholder="iskolar@university.edu.ph" autocomplete="email" required />
            </div>
            <span class="field-error" id="loginEmailError">Please enter a valid email address.</span>
          </div>

          <div class="field-group">
            <label class="field-label" for="loginPassword">Password</label>
            <div class="input-wrap">
              ${icons.lock}
              <input class="field-input" type="password" id="loginPassword" placeholder="Enter your password" autocomplete="current-password" required />
              <button type="button" class="eye-btn" data-toggle-pass="loginPassword" aria-label="Show password">${icons.eyeOpen}</button>
            </div>
            <span class="field-error" id="loginPasswordError">Please enter your password.</span>
          </div>

          <div class="form-row-between">
            <label class="checkbox-label" for="rememberMe">
              <input type="checkbox" id="rememberMe" checked />
              <span>Remember Me</span>
            </label>
            <button type="button" class="inline-link" id="openForgotBtn">Forgot Password?</button>
          </div>

          <button type="submit" class="btn-primary">
            <span>Log In</span>
            ${icons.arrowRight}
          </button>
        </form>

        <div class="divider">OR</div>

        <button type="button" class="btn-google" id="googleLoginBtn">
          ${icons.google}
          <span>Continue with Google</span>
        </button>

        <p class="auth-switch">
          Don't have an account?
          <button type="button" data-nav="signup">Sign Up</button>
        </p>
      </div>
    </section>
  `
}

export function initLoginScreen(goToScreen, onAuthenticated) {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = document.getElementById('loginEmail').value.trim()
    const pass = document.getElementById('loginPassword').value

    const okEmail = setFieldError('loginEmail', 'loginEmailError', !isValidEmail(email))
    const okPass = setFieldError('loginPassword', 'loginPasswordError', pass.length === 0)

    if (!okEmail || !okPass) return

    const submitButton = e.currentTarget.querySelector('button[type="submit"]')
    if (submitButton) submitButton.disabled = true
    try {
      const remember = document.getElementById('rememberMe').checked
      const { data, error } = await signInWithEmail(email, pass, remember)
      if (error) throw error
      setUserFromAuth(data.user)
      onAuthenticated()
      goToScreen('screen-app-shell')
      showToast('Signed in! Welcome back, Iskolar.')
    } catch (error) {
      showToast(getAuthErrorMessage(error, 'Unable to sign in. Please try again.'))
    } finally {
      if (submitButton) submitButton.disabled = false
    }
  })

  document.getElementById('googleLoginBtn').addEventListener('click', () => {
    showToast('Google sign-in is not configured yet. Use email and password for now.')
  })

  document.getElementById('openForgotBtn').addEventListener('click', () => {
    openSheet(
      'Forgot Password?',
      'Enter your institutional email address to receive password recovery instructions.',
      `
        <div class="field-group" style="margin-bottom: 14px;">
          <input class="field-input" style="padding-left: 14px;" type="email" id="resetEmailInput" placeholder="iskolar@university.edu.ph" />
        </div>
        <button type="button" class="btn-primary" id="sendResetBtn">Send Recovery Link</button>
      `
    )
    document.getElementById('sendResetBtn').addEventListener('click', async (e) => {
      const val = document.getElementById('resetEmailInput').value.trim()
      if (!isValidEmail(val)) {
        showToast('Enter a valid email address to receive a recovery link.')
        return
      }
      const button = e.currentTarget
      button.disabled = true
      try {
        const { error } = await sendPasswordReset(val)
        if (error) throw error
        closeSheet()
        showToast('If an account exists for that email, a recovery link will be sent.')
      } catch (error) {
        showToast(getAuthErrorMessage(error, 'Could not send the recovery email. Please try again.'))
      } finally {
        button.disabled = false
      }
    })
  })
}

export function openPasswordRecoverySheet(goToScreen) {
  openSheet(
    'Set a New Password',
    'Choose a new password for your Elevora account.',
    `
      <div class="field-group" style="margin-bottom: 12px;">
        <input class="field-input" style="padding-left: 14px;" type="password" id="recoveryPassword" placeholder="New password (min. 8 characters)" autocomplete="new-password" />
      </div>
      <div class="field-group" style="margin-bottom: 14px;">
        <input class="field-input" style="padding-left: 14px;" type="password" id="recoveryPasswordConfirm" placeholder="Confirm new password" autocomplete="new-password" />
      </div>
      <button type="button" class="btn-primary" id="saveRecoveryPasswordBtn">Save New Password</button>
    `
  )

  document.getElementById('saveRecoveryPasswordBtn').addEventListener('click', async (e) => {
    const password = document.getElementById('recoveryPassword').value
    const confirmation = document.getElementById('recoveryPasswordConfirm').value
    if (password.length < 8) {
      showToast('Password must be at least 8 characters.')
      return
    }
    if (password !== confirmation) {
      showToast('The passwords do not match.')
      return
    }

    const button = e.currentTarget
    button.disabled = true
    try {
      const { error } = await saveNewPassword(password)
      if (error) throw error
      closeSheet()
      showToast('Your password has been updated.')
      goToScreen('screen-app-shell')
    } catch (error) {
      showToast(getAuthErrorMessage(error, 'Could not update the password. Request a new recovery link and try again.'))
    } finally {
      button.disabled = false
    }
  })
}
