import { supabase, setRememberSession } from '../supabaseClient.js'

export function signUpWithEmail({ email, password, fullName, studentId }) {
  return supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        full_name: fullName,
        student_id: studentId,
      },
    },
  })
}

export function signInWithEmail(email, password, remember = true) {
  setRememberSession(remember)
  return supabase.auth.signInWithPassword({ email, password })
}

export function signOutUser() {
  return supabase.auth.signOut()
}

export function sendPasswordReset(email) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  })
}

export function saveNewPassword(password) {
  return supabase.auth.updateUser({ password })
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange(callback)
}

export function getAuthErrorMessage(error, fallback = 'Authentication could not be completed. Please try again.') {
  const message = String(error?.message || '').toLowerCase()

  if (message.includes('invalid login credentials')) {
    return 'The email or password is incorrect. Please check them and try again.'
  }
  if (message.includes('email not confirmed')) {
    return 'Please confirm your email using the link we sent before signing in.'
  }
  if (message.includes('user already registered') || message.includes('already been registered')) {
    return 'An account already exists with this email. Try signing in instead.'
  }
  if (message.includes('password should be at least')) {
    return error.message
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'Could not reach Supabase. Check your connection and project settings, then try again.'
  }

  return error?.message || fallback
}
