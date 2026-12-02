import { createContext, useContext, useEffect, useState, useCallback, useMemo, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import type { UserRole } from '@/shared/types/domain.types'
import { toast } from 'sonner'

interface EmailAuthResult {
  error: string | null
  needsConfirmation?: boolean
}

interface AuthContextType {
  user: User | null
  role: UserRole | null
  loading: boolean
  isAuthenticated: boolean
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<EmailAuthResult>
  signUpWithEmail: (email: string, password: string, fullName: string, cargo?: string) => Promise<EmailAuthResult>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)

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
      Promise.resolve().then(() => {
        if (active) {
          setUser(null)
          setRole(null)
          setLoading(false)
        }
      })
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
      toast.error('Supabase no está configurado en las variables de entorno.')
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/solicitudes`,
      },
    })
    if (error) {
      toast.error(error.message || 'No se pudo iniciar sesión con Google')
    }
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<EmailAuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase no está configurado en las variables de entorno.' }
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      return { error: error.message }
    }
    if (data.user) {
      applyRealSession(data.user)
    }
    return { error: null }
  }, [applyRealSession])

  const signUpWithEmail = useCallback(async (
    email: string,
    password: string,
    fullName: string,
    cargo?: string
  ): Promise<EmailAuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase no está configurado en las variables de entorno.' }
    }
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
      return { error: error.message }
    }
    if (data.session?.user) {
      applyRealSession(data.session.user)
      return { error: null, needsConfirmation: false }
    }
    return { error: null, needsConfirmation: true }
  }, [applyRealSession])

  const signOut = useCallback(async () => {
    localStorage.removeItem('demo_active_role')
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut()
      } catch {
        // offline fallback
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

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un <AuthProvider>')
  }
  return context
}
