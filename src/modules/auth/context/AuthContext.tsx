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
  isDemoSession: boolean
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<EmailAuthResult>
  signUpWithEmail: (email: string, password: string, fullName: string, cargo?: string) => Promise<EmailAuthResult>
  setRoleAsDemo: (role: UserRole) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

const DEMO_USERS: Record<UserRole, { id: string; email: string; name: string; cargo: string }> = {
  solicitante: {
    id: 'demo-solicitante-01',
    email: 'andrea.moreno@organizacion.com',
    name: 'Dra. Andrea Moreno',
    cargo: 'Jefe de Farmacia',
  },
  coordinador: {
    id: 'demo-coordinador-01',
    email: 'coordinacion.logistica@organizacion.com',
    name: 'Ing. Carlos Mendoza',
    cargo: 'Coordinador de Logística y Despacho',
  },
  conductor: {
    id: 'demo-conductor-01',
    email: 'carlos.ruiz@organizacion.com',
    name: 'Carlos Ruiz',
    cargo: 'Operador Asignado - Móvil 01',
  },
  admin: {
    id: 'demo-admin-01',
    email: 'admin.transporte@organizacion.com',
    name: 'Administrador del Sistema',
    cargo: 'Director de Operaciones',
  },
}

function buildDemoUser(role: UserRole): User {
  const demo = DEMO_USERS[role]
  return {
    id: demo.id,
    email: demo.email,
    user_metadata: {
      full_name: demo.name,
      cargo: demo.cargo,
      role,
    },
  } as unknown as User
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [isDemoSession, setIsDemoSession] = useState(false)

  const applyDemoSession = useCallback((newRole: UserRole) => {
    localStorage.setItem('demo_active_role', newRole)
    setUser(buildDemoUser(newRole))
    setRole(newRole)
    setIsDemoSession(true)
    setLoading(false)
  }, [])

  const applyRealSession = useCallback((supaUser: User) => {
    localStorage.removeItem('demo_active_role')
    const supaRole = (supaUser.user_metadata?.role as UserRole) ?? 'solicitante'
    setUser(supaUser)
    setRole(supaRole)
    setIsDemoSession(false)
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    const savedDemoRole = localStorage.getItem('demo_active_role') as UserRole | null

    // Si Supabase no está configurado, operar en modo demostración
    if (!isSupabaseConfigured) {
      const fallbackRole = savedDemoRole && DEMO_USERS[savedDemoRole] ? savedDemoRole : 'solicitante'
      Promise.resolve().then(() => {
        if (active) applyDemoSession(fallbackRole)
      })
      return () => {
        active = false
      }
    }

    // Con Supabase configurado, priorizar la sesión real y escuchar cambios de auth
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      if (session?.user) {
        applyRealSession(session.user)
      } else if (savedDemoRole && DEMO_USERS[savedDemoRole]) {
        applyDemoSession(savedDemoRole)
      } else {
        setUser(null)
        setRole(null)
        setIsDemoSession(false)
        setLoading(false)
      }
    }).catch(() => {
      if (!active) return
      if (savedDemoRole && DEMO_USERS[savedDemoRole]) {
        applyDemoSession(savedDemoRole)
      } else {
        setUser(null)
        setRole(null)
        setIsDemoSession(false)
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (session?.user) {
        applyRealSession(session.user)
      } else if (event === 'SIGNED_OUT') {
        localStorage.removeItem('demo_active_role')
        setUser(null)
        setRole(null)
        setIsDemoSession(false)
        setLoading(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [applyDemoSession, applyRealSession])

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      toast.info('Modo demostración activo. Configura Supabase o usa los botones de prueba.')
      return
    }
    localStorage.removeItem('demo_active_role')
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
      toast.info('Modo demostración activo. Conecta Supabase en .env.local / Netlify para iniciar con tu correo.')
      return { error: 'Supabase no está configurado todavía.' }
    }
    localStorage.removeItem('demo_active_role')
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
      toast.info('Modo demostración activo. Conecta Supabase en .env.local / Netlify para registrar tu correo.')
      return { error: 'Supabase no está configurado todavía.' }
    }
    localStorage.removeItem('demo_active_role')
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
    setIsDemoSession(false)
    setLoading(false)
    window.location.href = '/login'
  }, [])

  const value = useMemo<AuthContextType>(() => ({
    user,
    role,
    loading,
    isAuthenticated: !!user,
    isDemoSession,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    setRoleAsDemo: applyDemoSession,
    signOut,
  }), [
    user,
    role,
    loading,
    isDemoSession,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    applyDemoSession,
    signOut,
  ])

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
