import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Set VITE_SUPABASE_URL and either VITE_SUPABASE_ANON_KEY or VITE_SUPABASE_PUBLISHABLE_KEY.'
  )
}

function isServiceRoleKey(key) {
  if (key.startsWith('sb_secret_')) return true

  const encodedPayload = key.split('.')[1]
  if (!encodedPayload) return false

  try {
    const base64Payload = encodedPayload
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(encodedPayload.length / 4) * 4, '=')
    return JSON.parse(atob(base64Payload)).role === 'service_role'
  } catch {
    return false
  }
}

if (isServiceRoleKey(supabaseKey)) {
  throw new Error('A Supabase service-role key must never be used in frontend code.')
}

let rememberCurrentSession = true

const authStorage = {
  getItem(key) {
    try {
      return localStorage.getItem(key) ?? sessionStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    try {
      const destination = rememberCurrentSession ? localStorage : sessionStorage
      const other = rememberCurrentSession ? sessionStorage : localStorage
      other.removeItem(key)
      destination.setItem(key, value)
    } catch {
      // Supabase reports storage failures through its auth operations.
    }
  },
  removeItem(key) {
    try {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
    } catch {
      // Ignore storage cleanup errors; the auth request still reports its result.
    }
  },
}

export function setRememberSession(remember) {
  rememberCurrentSession = Boolean(remember)
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: authStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
