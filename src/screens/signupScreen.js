import { icons } from '../utils/icons.js'
import { isValidEmail, setFieldError } from '../utils/validation.js'
import { userState, saveState } from '../utils/store.js'
import { showToast } from '../components/toast.js'
import { openSheet, closeSheet } from '../components/modalSheet.js'
import { supabase } from '../supabaseClient.js'

export function signupScreenTemplate() {
  return `
    <section class="screen auth-screen" id="screen-signup" aria-label="Elevora Sign Up Screen">
      <div class="status-bar-mock">
        <span>9:41</span>
        <div class="dynamic-island"></div>
        <span>5G 100%</span>
      </div>

      <div class="auth-scroll" id="signupScroll">
        <header class="brand-header">
          <div class="brand-row">
            <div class="brand-logo-badge">
              <img src="/logo.svg" alt="Elevora Logo" />
            </div>
            <span class="brand-wordmark">ELEVORA</span>
          </div>
          <h2 class="auth-heading">Join Elevora!</h2>
          <p class="auth-subtext">Create your account and start your learning journey.</p>
        </header>

        <form class="auth-form" id="signupForm" novalidate>
          <div class="field-group">
            <label class="field-label" for="signupName">Full Name</label>
            <div class="input-wrap">
              ${icons.user}
              <input class="field-input" type="text" id="signupName" placeholder="Juan Dela Cruz" autocomplete="name" required />
            </div>
            <span class="field-error" id="signupNameError">Please enter your full name.</span>
          </div>

          <div class="field-group">
            <label class="field-label" for="signupEmail">Email Address</label>
            <div class="input-wrap">
              ${icons.mail}
              <input class="field-input" type="email" id="signupEmail" placeholder="iskolar@university.edu.ph" autocomplete="email" required />
            </div>
            <span class="field-error" id="signupEmailError">Please enter a valid email address.</span>
          </div>

          <div class="field-group">
            <label class="field-label" for="signupStudentId">Student ID</label>
            <div class="input-wrap">
              ${icons.idCard}
              <input class="field-input" type="text" id="signupStudentId" placeholder="2026-00142-MN-0" required />
            </div>
            <span class="field-error" id="signupIdError">Please enter your Student ID number.</span>
          </div>

          <div class="field-group">
            <label class="field-label" for="signupPassword">Password</label>
            <div class="input-wrap">
              ${icons.lock}
              <input class="field-input" type="password" id="signupPassword" placeholder="Create a password (min. 8 chars)" autocomplete="new-password" required />
              <button type="button" class="eye-btn" data-toggle-pass="signupPassword" aria-label="Show password">${icons.eyeOpen}</button>
            </div>
            <span class="field-error" id="signupPasswordError">Password must be at least 8 characters.</span>
          </div>

          <div class="field-group">
            <label class="field-label" for="signupConfirm">Confirm Password</label>
            <div class="input-wrap">
              ${icons.shieldCheck}
              <input class="field-input" type="password" id="signupConfirm" placeholder="Re-enter your password" autocomplete="new-password" required />
              <button type="button" class="eye-btn" data-toggle-pass="signupConfirm" aria-label="Show password">${icons.eyeOpen}</button>
            </div>
            <span class="field-error" id="signupConfirmError">Passwords do not match.</span>
          </div>

          <div class="field-group">
            <label class="checkbox-label" for="agreeTerms">
              <input type="checkbox" id="agreeTerms" />
              <span>
                I agree to the
                <button type="button" class="inline-link" style="padding:0;" data-legal="terms">Terms and Conditions</button>
                and acknowledge the
                <button type="button" class="inline-link" style="padding:0;" data-legal="privacy">Privacy Notice</button>.
              </span>
            </label>
            <span class="field-error" id="termsError">Please accept the Terms and Conditions to continue.</span>
          </div>

          <button type="submit" class="btn-primary">
            <span>Create Account</span>
          </button>
        </form>

        <p class="auth-switch">
          Already have an account?
          <button type="button" data-nav="login">Log In</button>
        </p>
      </div>
    </section>
  `
}

export function initSignupScreen(goToScreen, onAuthenticated) {
  document.getElementById('signupForm').addEventListener('submit', async (e) => {
    e.preventDefault()
    const name = document.getElementById('signupName').value.trim()
    const email = document.getElementById('signupEmail').value.trim()
    const studentId = document.getElementById('signupStudentId').value.trim()
    const pass = document.getElementById('signupPassword').value
    const confirm = document.getElementById('signupConfirm').value
    const agreed = document.getElementById('agreeTerms').checked

    const okName = setFieldError('signupName', 'signupNameError', name.length < 2)
    const okEmail = setFieldError('signupEmail', 'signupEmailError', !isValidEmail(email))
    const okId = setFieldError('signupStudentId', 'signupIdError', studentId.length < 4)
    const okPass = setFieldError('signupPassword', 'signupPasswordError', pass.length < 8)
    const okConfirm = setFieldError('signupConfirm', 'signupConfirmError', confirm !== pass || confirm.length === 0)
    const okTerms = setFieldError(null, 'termsError', !agreed)

    if (okName && okEmail && okId && okPass && okConfirm && okTerms) {
      const submitButton = e.target.querySelector('button[type="submit"]')
      submitButton.disabled = true

      const { data, error } = await supabase.auth.signUp({
        email,
        password: pass,
        options: {
          data: {
            full_name: name,
            student_id: studentId,
            role: 'Student',
          },
        },
      })

      submitButton.disabled = false

      if (error) {
        showToast(error.message)
        return
      }

      userState.fullName = name
      userState.email = email
      userState.studentId = studentId
      userState.role = 'Student'

      if (data.session) {
        userState.isAuthenticated = true
        userState.hasCompletedSetup = false
        saveState()
        onAuthenticated()
        e.target.reset()
        goToScreen('profile-setup')
        showToast('Account created! Complete your profile.')
      } else {
        showToast('Check your email to confirm your account.')
        e.target.reset()
        goToScreen('login')
      }
    }
  })

  document.querySelectorAll('[data-legal]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      const isTerms = btn.dataset.legal === 'terms'
      openSheet(
        isTerms ? 'Terms and Conditions' : 'Privacy Notice',
        isTerms
          ? 'Elevora LMS is provided for enrolled students and academic institutions.'
          : 'Your Student ID, email, and academic records are encrypted and protected under institutional data privacy policies.',
        `<button type="button" class="btn-primary" id="closeLegalBtn">Got It</button>`
      )
      document.getElementById('closeLegalBtn').addEventListener('click', closeSheet)
    })
  })
}