import { createContext, useContext, useEffect, useState, useCallback, useMemo, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import type { UserRole } from '@/shared/types/domain.types'
import { toast } from 'sonner'

interface AuthContextType {
  user: User | null
  role: UserRole | null
  loading: boolean
  isAuthenticated: boolean
  signInWithGoogle: () => Promise<void>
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)

  const setRoleAsDemo = useCallback((newRole: UserRole) => {
    localStorage.setItem('demo_active_role', newRole)
    const demo = DEMO_USERS[newRole]
    const mockUser = {
      id: demo.id,
      email: demo.email,
      user_metadata: {
        full_name: demo.name,
        cargo: demo.cargo,
        role: newRole,
      },
    } as unknown as User

    setUser(mockUser)
    setRole(newRole)
    setLoading(false)
  }, [])

  useEffect(() => {
    // 1. Revisar si hay sesión demo en localStorage
    const savedDemoRole = localStorage.getItem('demo_active_role') as UserRole | null
    if (savedDemoRole && DEMO_USERS[savedDemoRole]) {
      setRoleAsDemo(savedDemoRole)
      return
    }

    // 2. Si Supabase no está configurado, iniciar inmediatamente en demo (solicitante)
    if (!isSupabaseConfigured) {
      setRoleAsDemo('solicitante')
      return
    }

    // 3. Si hay Supabase configurado, consultar sesión real
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const supaUser = session.user
        const supaRole = (supaUser.user_metadata?.role as UserRole) ?? 'solicitante'
        setUser(supaUser)
        setRole(supaRole)
        setLoading(false)
      } else {
        setRoleAsDemo('solicitante')
      }
    }).catch(() => {
      setRoleAsDemo('solicitante')
    })
  }, [setRoleAsDemo])

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      toast.info('Modo demostración activo. Puedes acceder directamente usando los botones de prueba.')
      return
    }
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/solicitudes`,
      },
    })
  }, [])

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
    setRoleAsDemo,
    signOut,
  }), [user, role, loading, signInWithGoogle, setRoleAsDemo, signOut])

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
