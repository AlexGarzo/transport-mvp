/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

const supabaseUrl = rawUrl?.trim()
const supabaseAnonKey = rawKey?.trim()

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  supabaseUrl !== 'https://placeholder.supabase.co'
)

if (!isSupabaseConfigured) {
  console.warn(
    '[Supabase] Variables de entorno VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY no configuradas. La aplicación operará en modo demostración/local.'
  )
}

/** Cliente único de Supabase — importar desde aquí en todo el proyecto. */
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl! : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey! : 'placeholder-anon-key'
)
