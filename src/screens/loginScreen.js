import { icons } from '../utils/icons.js'
import { isValidEmail, setFieldError } from '../utils/validation.js'
import { userState, saveState } from '../utils/store.js'
import { showToast } from '../components/toast.js'
import { openSheet, closeSheet } from '../components/modalSheet.js'
import { supabase } from '../supabaseClient.js'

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

    if (okEmail && okPass) {
      const submitButton = e.target.querySelector('button[type="submit"]')
      submitButton.disabled = true

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: pass,
      })

      submitButton.disabled = false

      if (error) {
        showToast(error.message)
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single()

      userState.email = email
      userState.isAuthenticated = true
      userState.fullName = profile?.full_name || ''
      userState.studentId = profile?.student_id || ''
      userState.contactNumber = profile?.contact_number || ''
      userState.program = profile?.college_program || ''
      userState.role = profile?.role || 'Student'
      userState.yearLevel = profile?.year_level || '1st Year'
      userState.avatarType = profile?.avatar_type || 'preset'
      userState.avatarId = profile?.avatar_url?.startsWith('owl-') ? profile.avatar_url : userState.avatarId
      userState.customAvatarUrl = profile?.avatar_type === 'custom' ? profile.avatar_url || '' : ''
      userState.hasCompletedSetup = Boolean(profile?.college_program)
      saveState()
      onAuthenticated()
      goToScreen(userState.hasCompletedSetup ? 'screen-app-shell' : 'profile-setup')
      showToast('Signed in! Welcome back, Iskolar.')
    }
  })

  document.getElementById('googleLoginBtn').addEventListener('click', async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) showToast(error.message)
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
    document.getElementById('sendResetBtn').addEventListener('click', async () => {
      const val = document.getElementById('resetEmailInput').value.trim()
      if (!val) return
      const { error } = await supabase.auth.resetPasswordForEmail(val, {
        redirectTo: `${window.location.origin}/`,
      })
      if (error) {
        showToast(error.message)
        return
      }
      closeSheet()
      showToast(`Recovery link sent to ${val}`)
    })
  })
}