import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Truck, LogIn, UserCheck, Mail, Lock, User, Briefcase, Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { isSupabaseConfigured } from '@/shared/lib/supabase'
import type { UserRole } from '@/shared/types/domain.types'

export function LoginPage() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, setRoleAsDemo, loading } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [cargo, setCargo] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleDemoLogin = (role: UserRole) => {
    setRoleAsDemo(role)
    if (role === 'solicitante') navigate('/solicitudes')
    else if (role === 'coordinador' || role === 'admin') navigate('/coordinacion')
    else if (role === 'conductor') navigate('/conductor')
  }

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) return

    setSubmitting(true)
    try {
      if (mode === 'login') {
        const { error } = await signInWithEmail(email, password)
        if (error) {
          toast.error('No se pudo iniciar sesión', { description: error })
          return
        }
        toast.success('¡Sesión iniciada!')
        navigate('/solicitudes')
      } else {
        if (!fullName.trim()) {
          toast.error('Ingresa tu nombre completo')
          return
        }
        const { error, needsConfirmation } = await signUpWithEmail(email, password, fullName, cargo)
        if (error) {
          toast.error('No se pudo crear la cuenta', { description: error })
          return
        }
        if (needsConfirmation) {
          toast.success('Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.')
          setMode('login')
          setPassword('')
        } else {
          toast.success('¡Cuenta creada e iniciada!')
          navigate('/solicitudes')
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 w-full max-w-md space-y-5 border border-gray-100">
        {/* Logo e identidad */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 shadow-lg text-white">
            <Truck className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Transporte Corporativo</h1>
            <p className="text-xs text-gray-500 mt-0.5">Sistema de Gestión y Despacho Logístico</p>
          </div>
        </div>

        {/* Formulario con Correo y Contraseña */}
        <div className="pt-2 border-t border-gray-100 space-y-3">
          <div className="flex rounded-xl bg-gray-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                mode === 'login' ? 'bg-white text-blue-700 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                mode === 'register' ? 'bg-white text-blue-700 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Crear Cuenta
            </button>
          </div>

          {!isSupabaseConfigured && (
            <p className="text-2xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Modo demostración activo: conecta Supabase en las variables de entorno para usar tu correo personal.
            </p>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-2.5">
            {mode === 'register' && (
              <>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="Nombre completo"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Cargo / Área (opcional)"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="tu.correo@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="Contraseña (mín. 6 caracteres)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Procesando...
                </>
              ) : mode === 'login' ? (
                'Ingresar con mi correo'
              ) : (
                'Registrarme con mi correo'
              )}
            </button>
          </form>

          {/* Separador OAuth */}
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-gray-200" />
            <span className="flex-shrink mx-3 text-2xs text-gray-400 uppercase font-semibold">o también</span>
            <div className="flex-grow border-t border-gray-200" />
          </div>

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-400 transition-all disabled:opacity-50 shadow-2xs cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continuar con Google SSO
          </button>
        </div>

        {/* Acceso Rápido / Demostración */}
        <div className="pt-3 border-t border-gray-100 space-y-2.5">
          <p className="text-center text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center justify-center gap-1.5">
            <UserCheck className="w-4 h-4 text-blue-600" />
            Acceso Rápido de Prueba (Demo)
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => handleDemoLogin('solicitante')}
              className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-colors border border-blue-200 cursor-pointer"
            >
              <span>👤 Entrar como Solicitante</span>
              <span className="text-2xs text-blue-500 font-normal">Crear tickets</span>
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('coordinador')}
              className="w-full py-2 px-3 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-colors border border-purple-200 cursor-pointer"
            >
              <span>🖥️ Entrar como Coordinador</span>
              <span className="text-2xs text-purple-500 font-normal">Despacho & flota</span>
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('conductor')}
              className="w-full py-2 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-colors border border-amber-200 cursor-pointer"
            >
              <span>🚗 Entrar como Operador</span>
              <span className="text-2xs text-amber-600 font-normal">En campo</span>
            </button>
          </div>
        </div>

        {/* Pie */}
        <div className="flex items-center justify-center gap-2 text-2xs text-gray-400">
          <LogIn className="w-3 h-3" />
          <span>Sistema protegido con permisos RBAC</span>
        </div>
      </div>
    </div>
  )
}
