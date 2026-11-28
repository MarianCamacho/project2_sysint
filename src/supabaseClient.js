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

export const supabase = createClient(supabaseUrl, supabaseKey)