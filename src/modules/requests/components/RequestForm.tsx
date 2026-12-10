import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  Building2,
  MapPin,
  Calendar,
  Package,
  UserCheck,
  Thermometer,
  FileText,
  Send,
  Loader2,
  AlertCircle,
} from 'lucide-react'

import { requestSchema, type RequestFormValues } from '../schemas/requestSchema'
import { useAuth } from '@/modules/auth/hooks/useAuth'
import { useSedes } from '@/shared/hooks/useSedes'
import { useDependencias } from '@/shared/hooks/useDependencias'
import { FileUploadField } from './FileUploadField'
import { calcularPrioridadSugerida } from '@/shared/utils/prioridad'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import { isNetworkError } from '@/shared/lib/errors'
import type { Solicitud } from '@/shared/types/domain.types'

interface RequestFormProps {
  onSuccess?: () => void
  onCancel?: () => void
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const SERVICE_TYPES = [
  { id: 'TRANSPORTE_GENERAL', label: 'Transporte General', desc: 'Materiales, insumos, equipos o mensajería', icon: Package },
  { id: 'CARGA_BIOLOGICA', label: 'Carga Biológica', desc: 'Vacunación y cadena de frío estricta', icon: Thermometer },
  { id: 'DEVOLUCION_ACTIVOS', label: 'Activos', desc: 'Equipos o bienes por ingreso o retiro de personal', icon: FileText },
] as const

const cleanOptionalText = (value?: string): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

const getSedeDisplayName = (nombre: string): string =>
  nombre.trim().toLowerCase() === 'espacio' ? 'Spazio' : nombre

function buildLocalSolicitud(
  values: RequestFormValues,
  origen: string,
  prioridad: number,
  userInfo: { id: string; nombre: string; cargo: string; email: string }
): Partial<Solicitud> {
  const isBio = values.tipo === 'CARGA_BIOLOGICA'
  const isActivos = values.tipo === 'DEVOLUCION_ACTIVOS'

  return {
    solicitante_id: userInfo.id,
    solicitante_nombre: userInfo.nombre,
    solicitante_cargo: userInfo.cargo,
    solicitante_email: userInfo.email,
    sede_id: values.sede_id,
    dependencia_id: values.dependencia_id,
    tipo: values.tipo,
    insumos: cleanOptionalText(values.insumos) ?? undefined,
    origen,
    destino: values.destino.trim(),
    fecha_gestion: values.fecha_gestion,
    observaciones_solicitante: cleanOptionalText(values.observaciones_solicitante) ?? undefined,
    hora_en_sede: isBio ? (cleanOptionalText(values.hora_en_sede) ?? undefined) : undefined,
    hora_en_cava: isBio ? (cleanOptionalText(values.hora_en_cava) ?? undefined) : undefined,
    retirado_nombre: isActivos ? (cleanOptionalText(values.retirado_nombre) ?? undefined) : undefined,
    retirado_area: isActivos ? (cleanOptionalText(values.retirado_area) ?? undefined) : undefined,
    retirado_cargo: isActivos ? (cleanOptionalText(values.retirado_cargo) ?? undefined) : undefined,
    estado: 'RECIBIDO',
    prioridad_sugerida: prioridad,
    prioridad_manual: prioridad,
  }
}

function toDatabasePayload(localSolicitud: Partial<Solicitud>) {
  return {
    solicitante_id: localSolicitud.solicitante_id,
    solicitante_nombre: localSolicitud.solicitante_nombre,
    solicitante_cargo: localSolicitud.solicitante_cargo,
    solicitante_email: localSolicitud.solicitante_email,
    sede_id: localSolicitud.sede_id,
    dependencia_id: localSolicitud.dependencia_id,
    tipo: localSolicitud.tipo,
    insumos: localSolicitud.insumos ?? null,
    origen: localSolicitud.origen,
    destino: localSolicitud.destino,
    fecha_gestion: localSolicitud.fecha_gestion,
    observaciones_solicitante: localSolicitud.observaciones_solicitante ?? null,
    hora_en_sede: localSolicitud.hora_en_sede ?? null,
    hora_en_cava: localSolicitud.hora_en_cava ?? null,
    retirado_nombre: localSolicitud.retirado_nombre ?? null,
    retirado_area: localSolicitud.retirado_area ?? null,
    retirado_cargo: localSolicitud.retirado_cargo ?? null,
    estado: 'RECIBIDO',
    prioridad_sugerida: localSolicitud.prioridad_sugerida,
    prioridad_manual: localSolicitud.prioridad_manual,
  }
}

async function uploadRequestAttachments(solicitudId: string, files: File[]) {
  for (const file of files) {
    const filePath = `solicitudes/${solicitudId}/${Date.now()}-${file.name}`
    const { error: uploadError } = await supabase.storage
      .from('adjuntos-solicitudes')
      .upload(filePath, file)
    if (uploadError) {
      console.error('Error subiendo archivo:', uploadError)
      toast.warning(`No se pudo subir el archivo: ${file.name}`)
    }
  }
}

export function RequestForm({ onSuccess, onCancel }: RequestFormProps) {
  const { user } = useAuth()
  const { sedes, loading: loadingSedes } = useSedes()
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [defaultDate] = useState(() => new Date().toISOString().split('T')[0])

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RequestFormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      tipo: 'TRANSPORTE_GENERAL',
      fecha_gestion: defaultDate,
      sede_id: '',
      dependencia_id: '',
      destino: '',
      insumos: '',
      observaciones_solicitante: '',
    },
  })

  const selectedSedeId = useWatch({ control, name: 'sede_id' })
  const selectedTipo = useWatch({ control, name: 'tipo' })
  const isActivos = selectedTipo === 'DEVOLUCION_ACTIVOS'
  const { dependencias, loading: loadingDeps } = useDependencias(selectedSedeId)

  const onSubmit = async (values: RequestFormValues) => {
    setIsSubmitting(true)
    try {
      const prioridad = calcularPrioridadSugerida({
        tipo: values.tipo,
        fecha_gestion: values.fecha_gestion,
      })

      const sedeOrigen = sedes.find((sede) => sede.id === values.sede_id)
      const origenNombre = sedeOrigen ? getSedeDisplayName(sedeOrigen.nombre) : 'Sede seleccionada'

      if (!isSupabaseConfigured) {
        const localRecord = buildLocalSolicitud(values, origenNombre, prioridad, {
          id: user?.id || 'demo-user',
          nombre: user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Usuario Colaborador',
          cargo: user?.user_metadata?.cargo || 'Colaborador Institucional',
          email: user?.email || 'colaborador@empresa.local',
        })
        LocalStore.saveSolicitud(localRecord)
        toast.success(`Solicitud registrada con éxito (Prioridad calculada: ${prioridad})`)
        onSuccess?.()
        return
      }

      if (!UUID_REGEX.test(values.sede_id) || !UUID_REGEX.test(values.dependencia_id)) {
        toast.error('Catálogos locales desactualizados', {
          description: 'Recarga la página para cargar las sedes y dependencias reales desde Supabase.',
        })
        return
      }

      const { data: authData } = await supabase.auth.getUser()
      const activeUser = authData.user ?? user
      if (!activeUser?.id) {
        toast.error('Tu sesión no está activa', {
          description: 'Cierra sesión y vuelve a ingresar antes de enviar la solicitud.',
        })
        return
      }

      const record = buildLocalSolicitud(values, origenNombre, prioridad, {
        id: activeUser.id,
        nombre: activeUser.user_metadata?.full_name || activeUser.email?.split('@')[0] || 'Usuario Colaborador',
        cargo: activeUser.user_metadata?.cargo || 'Colaborador Institucional',
        email: activeUser.email || '',
      })

      const { data, error } = await supabase
        .from('solicitudes')
        .insert([toDatabasePayload(record)])
        .select()

      if (error) {
        console.error('Error insertando solicitud en Supabase:', error)
        if (isNetworkError(error)) {
          LocalStore.saveSolicitud(record)
          toast.warning('Solicitud guardada localmente (sin conexión al servidor)', {
            description: `Prioridad calculada: ${prioridad}. Se sincronizará cuando se restablezca la conexión.`,
          })
        } else {
          toast.error('No se pudo registrar la solicitud en Supabase', {
            description: error.message || 'Verifica los datos seleccionados y los permisos de tu cuenta.',
          })
          return
        }
      } else {
        const solicitudId = data?.[0]?.id
        LocalStore.saveSolicitud({ ...record, id: solicitudId })

        if (selectedFiles.length > 0 && solicitudId) {
          await uploadRequestAttachments(solicitudId, selectedFiles)
        }

        toast.success(`Solicitud registrada con éxito (Prioridad asignada: ${prioridad})`)
      }

      onSuccess?.()
    } catch (err: unknown) {
      console.error(err)
      toast.error('Ocurrió un error al procesar el requerimiento')
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderSedeOptions = (useIdAsValue: boolean) =>
    loadingSedes ? (
      <option disabled>Cargando sedes...</option>
    ) : (
      sedes.map((s) => {
        const displayName = getSedeDisplayName(s.nombre)
        return (
          <option key={s.id} value={useIdAsValue ? s.id : displayName} translate="no">
            {displayName}
          </option>
        )
      })
    )

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-sm">
      <div className="bg-blue-50/60 rounded-xl p-4 border border-blue-100 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between text-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">Solicitante</span>
          <p className="font-medium text-gray-800">
            {user?.user_metadata?.full_name || user?.email || 'Usuario Activo en Sesión'}
          </p>
          <p className="text-xs text-gray-500">
            {user?.user_metadata?.cargo || 'Colaborador Institucional'} • {user?.email || 'Sesión institucional'}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white rounded-full text-xs font-medium text-blue-700 border border-blue-200 shadow-2xs">
          <UserCheck className="w-3.5 h-3.5" />
          Perfil Verificado
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Tipo de Requerimiento *
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SERVICE_TYPES.map(({ id, label, desc, icon: Icon }) => (
            <label
              key={id}
              className={`relative flex flex-col p-4 border rounded-xl cursor-pointer transition-all ${
                selectedTipo === id
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20'
                  : 'border-gray-200 hover:border-gray-300 bg-white'
              }`}
            >
              <input
                type="radio"
                value={id}
                {...register('tipo', {
                  onChange: (e) => {
                    if ((e.target.value === 'DEVOLUCION_ACTIVOS') !== isActivos) {
                      setValue('destino', '')
                    }
                  },
                })}
                className="sr-only"
              />
              <div className="flex items-center gap-2 font-semibold text-sm text-gray-900 mb-1">
                <Icon className={`w-4 h-4 ${selectedTipo === id ? 'text-blue-600' : 'text-gray-500'}`} />
                {label}
              </div>
              <p className="text-xs text-gray-500 line-clamp-2">{desc}</p>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Sede de Origen *
          </label>
          <div className="relative">
            <Building2 className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            <select
              {...register('sede_id', {
                onChange: () => {
                  setValue('dependencia_id', '')
                },
              })}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
            >
              <option value="">Selecciona una sede...</option>
              {renderSedeOptions(true)}
            </select>
          </div>
          {errors.sede_id && (
            <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {errors.sede_id.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Dependencia / Área Solicitante *
          </label>
          <select
            {...register('dependencia_id')}
            disabled={!selectedSedeId || loadingDeps}
            className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
          >
            <option value="">
              {!selectedSedeId ? 'Primero selecciona una sede...' : loadingDeps ? 'Cargando áreas...' : 'Selecciona una dependencia...'}
            </option>
            {dependencias.map((d) => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
          {errors.dependencia_id && (
            <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {errors.dependencia_id.message}
            </p>
          )}
        </div>
      </div>

      {selectedTipo === 'CARGA_BIOLOGICA' && (
        <div className="p-5 bg-sky-50/60 rounded-xl border border-sky-200 space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center gap-2 text-sky-800 font-semibold text-sm">
            <Thermometer className="w-4 h-4" />
            <span>Control de Cadena de Frío y Horarios Críticos</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Hora Estimada en Sede *</label>
              <input
                type="time"
                {...register('hora_en_sede')}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
              />
              {errors.hora_en_sede && <p className="text-xs text-red-500 mt-1">{errors.hora_en_sede.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Hora Estimada en Cava *</label>
              <input
                type="time"
                {...register('hora_en_cava')}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
              />
              {errors.hora_en_cava && <p className="text-xs text-red-500 mt-1">{errors.hora_en_cava.message}</p>}
            </div>
          </div>
          <p className="text-xs text-sky-700">
            Nota: Por confidencialidad, no incluya nombres de pacientes ni historias clínicas; indique únicamente el tipo de biológico o insumo.
          </p>
        </div>
      )}

      {selectedTipo === 'DEVOLUCION_ACTIVOS' && (
        <div className="p-5 bg-purple-50/60 rounded-xl border border-purple-200 space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center gap-2 text-purple-800 font-semibold text-sm">
            <FileText className="w-4 h-4" />
            <span>Datos de Colaborador / Activos Institucionales</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Nombre del Colaborador *</label>
              <input
                type="text"
                placeholder="Nombre completo"
                {...register('retirado_nombre')}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
              />
              {errors.retirado_nombre && <p className="text-xs text-red-500 mt-1">{errors.retirado_nombre.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Área o Departamento *</label>
              <input
                type="text"
                placeholder="Área previa"
                {...register('retirado_area')}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
              />
              {errors.retirado_area && <p className="text-xs text-red-500 mt-1">{errors.retirado_area.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Cargo Desempeñado</label>
              <input
                type="text"
                placeholder="Cargo"
                {...register('retirado_cargo')}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm"
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            {isActivos ? 'Punto de Destino (Dirección) *' : 'Punto de Destino *'}
          </label>
          <div className="relative">
            <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            {isActivos ? (
              <input
                type="text"
                placeholder="Ingresa la dirección de destino..."
                {...register('destino')}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            ) : (
              <select
                {...register('destino')}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              >
                <option value="">Selecciona una sede de destino...</option>
                {renderSedeOptions(false)}
              </select>
            )}
          </div>
          {errors.destino && (
            <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {errors.destino.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Fecha Requerida de Gestión *
          </label>
          <div className="relative">
            <Calendar className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            <input
              type="date"
              {...register('fecha_gestion')}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          {errors.fecha_gestion && <p className="text-xs text-red-500 mt-1">{errors.fecha_gestion.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Insumos o Elementos a Transportar
          </label>
          <textarea
            rows={3}
            placeholder="Detalle de bultos, cajas, equipos de cómputo, etc."
            {...register('insumos')}
            className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Observaciones del Solicitante
          </label>
          <textarea
            rows={3}
            placeholder="Instrucciones para el operador, contactos de entrega, accesos especiales..."
            {...register('observaciones_solicitante')}
            className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      <FileUploadField
        files={selectedFiles}
        onFilesChange={setSelectedFiles}
      />

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium rounded-xl text-sm shadow-md transition-all disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Procesando Registro...
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Enviar Solicitud
            </>
          )}
        </button>
      </div>
    </form>
  )
}
