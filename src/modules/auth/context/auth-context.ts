import { createContext } from 'react'
import type { User } from '@supabase/supabase-js'
import type { UserRole } from '@/shared/types/domain.types'

export interface EmailAuthResult {
  error: string | null
  needsConfirmation?: boolean
}

export interface AuthContextType {
  user: User | null
  role: UserRole | null
  loading: boolean
  isAuthenticated: boolean
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<EmailAuthResult>
  signUpWithEmail: (email: string, password: string, fullName: string, cargo?: string) => Promise<EmailAuthResult>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType | null>(null)
