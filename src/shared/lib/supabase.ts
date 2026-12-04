/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

const isPlaceholderEnvValue = (value?: string): boolean =>
  !value || /placeholder|xxxxxx|tu_anon_key|your[_-]|example/i.test(value.trim())

/**
 * Indica si Supabase cuenta con credenciales válidas en las variables de entorno.
 * Si no está configurado, la aplicación opera en modo de demostración local con LocalStore.
 */
export const isSupabaseConfigured = Boolean(
  envUrl &&
  envKey &&
  envUrl.startsWith('http') &&
  !isPlaceholderEnvValue(envUrl) &&
  !isPlaceholderEnvValue(envKey)
)

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase no está configurado o faltan variables de entorno (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). Operando en modo demostración con almacenamiento local persistente.'
  )
}

const supabaseUrl = isSupabaseConfigured ? envUrl! : 'https://placeholder.supabase.co'
const supabaseAnonKey = isSupabaseConfigured ? envKey! : 'placeholder-anon-key'

/** Cliente único de Supabase — importar desde aquí en todo el proyecto. */
export const supabase = createClient(supabaseUrl, supabaseAnonKey)
