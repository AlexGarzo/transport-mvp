import { useEffect, useState, useCallback, useMemo, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { getErrorMessage, isNetworkError } from '@/shared/lib/errors'
import type { UserRole } from '@/shared/types/domain.types'
import { toast } from 'sonner'
import { AuthContext, type AuthContextType, type EmailAuthResult } from './auth-context'

function formatAuthError(err: unknown, fallback: string): string {
  if (isNetworkError(err)) {
    return 'No se pudo conectar con Supabase. Verifica tu conexión o las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local.'
  }
  return getErrorMessage(err, fallback)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const applyRealSession = useCallback((supaUser: User) => {
    const supaRole = (supaUser.user_metadata?.role as UserRole) ?? 'solicitante'
    setUser(supaUser)
    setRole(supaRole)
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    localStorage.removeItem('demo_active_role')

    if (!isSupabaseConfigured) {
      return () => {
        active = false
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      if (session?.user) {
        applyRealSession(session.user)
      } else {
        setUser(null)
        setRole(null)
        setLoading(false)
      }
    }).catch(() => {
      if (!active) return
      setUser(null)
      setRole(null)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      if (session?.user) {
        applyRealSession(session.user)
      } else {
        setUser(null)
        setRole(null)
        setLoading(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [applyRealSession])

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase no está configurado en las variables de entorno (.env.local).')
      return
    }
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/solicitudes`,
        },
      })
      if (error) {
        toast.error(formatAuthError(error, 'No se pudo iniciar sesión con Google'))
      }
    } catch (err) {
      toast.error(formatAuthError(err, 'No se pudo iniciar sesión con Google'))
    }
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<EmailAuthResult> => {
    if (!isSupabaseConfigured) {
      return {
        error: 'Supabase no está configurado. Reemplaza los valores de plantilla en .env.local y reinicia el servidor.',
      }
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        return { error: formatAuthError(error, 'No se pudo iniciar sesión') }
      }
      if (data.user) {
        applyRealSession(data.user)
      }
      return { error: null }
    } catch (err) {
      return { error: formatAuthError(err, 'No se pudo iniciar sesión') }
    }
  }, [applyRealSession])

  const signUpWithEmail = useCallback(async (
    email: string,
    password: string,
    fullName: string,
    cargo?: string
  ): Promise<EmailAuthResult> => {
    if (!isSupabaseConfigured) {
      return {
        error: 'Supabase no está configurado. Reemplaza los valores de plantilla en .env.local y reinicia el servidor.',
      }
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/solicitudes`,
          data: {
            full_name: fullName.trim(),
            cargo: cargo?.trim() || 'Colaborador Institucional',
            role: 'solicitante',
          },
        },
      })
      if (error) {
        return { error: formatAuthError(error, 'No se pudo crear la cuenta') }
      }
      if (data.session?.user) {
        applyRealSession(data.session.user)
        return { error: null, needsConfirmation: false }
      }
      return { error: null, needsConfirmation: true }
    } catch (err) {
      return { error: formatAuthError(err, 'No se pudo crear la cuenta') }
    }
  }, [applyRealSession])

  const signOut = useCallback(async () => {
    localStorage.removeItem('demo_active_role')
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut()
      } catch {
        // Permite cerrar sesión localmente aunque falle la red
      }
    }
    setUser(null)
    setRole(null)
    setLoading(false)
    window.location.href = '/login'
  }, [])

  const value = useMemo<AuthContextType>(() => ({
    user,
    role,
    loading,
    isAuthenticated: !!user,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  }), [user, role, loading, signInWithGoogle, signInWithEmail, signUpWithEmail, signOut])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
