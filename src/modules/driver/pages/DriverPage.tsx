import { useState } from 'react'
import { AppLayout } from '@/shared/components/AppLayout'
import { useDriverAssignments } from '../hooks/useDriverAssignments'
import { useAuth } from '@/modules/auth/hooks/useAuth'
import { useVehiculos } from '@/shared/hooks/useVehiculos'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import { toast } from 'sonner'
import {
  Car,
  MapPin,
  CheckCircle,
  Navigation,
  Thermometer,
  ClipboardCheck,
  MessageSquare,
  Calendar,
  Package,
  Truck,
  FileDown,
} from 'lucide-react'
import { TIPO_LABELS, getPrioridadColor } from '@/shared/utils/prioridad'
import type { EstadoSolicitud, Solicitud } from '@/shared/types/domain.types'
import { ActaEntregaModal, type ActaCompletionResult } from '../components/ActaEntregaModal'
import {
  buildActaHtml,
  buildActaNumero,
  downloadActaForSolicitud,
  generateActaPdf,
  saveLocalActa,
  type ActaEntregaData,
} from '../utils/actaEntrega'

const STATUS_BADGE_MAP: Record<EstadoSolicitud, { label: string; classes: string }> = {
  RECIBIDO: { label: 'Recibido (Por Recepcionar)', classes: 'bg-blue-100 text-blue-800 border border-blue-200' },
  EN_PROCESO: { label: 'En Proceso', classes: 'bg-purple-100 text-purple-800 border border-purple-200' },
  EN_CAMINO: { label: 'En Camino', classes: 'bg-amber-100 text-amber-800 border border-amber-200' },
  COMPLETADO: { label: 'Completado', classes: 'bg-emerald-100 text-emerald-800 border border-emerald-200' },
  CANCELADO: { label: 'Cancelado', classes: 'bg-red-100 text-red-800 border border-red-200' },
}

export function DriverPage() {
  const { user } = useAuth()
  const { asignaciones, loading, refetch } = useDriverAssignments()
  const { vehiculos } = useVehiculos(false)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [vehiculosDraft, setVehiculosDraft] = useState<Record<string, string>>({})
  const [notasDraft, setNotasDraft] = useState<Record<string, string>>({})
  const [actaTarget, setActaTarget] = useState<Solicitud | null>(null)

  const getSelectedVehiculo = (sol: Solicitud) =>
    vehiculosDraft[sol.id] ?? sol.vehiculo_id ?? ''

  const getSelectedNota = (sol: Solicitud) =>
    notasDraft[sol.id] ?? sol.notas_logistica ?? ''

  const getVehiculoTexto = (sol: Solicitud) => {
    const selectedId = getSelectedVehiculo(sol)
    const found = vehiculos.find(v => v.id === selectedId) ?? sol.vehiculos
    return found ? `${found.tipo.toUpperCase()} (${found.placa})` : 'Sin vehículo asignado'
  }

  const updateSolicitudEstado = async (
    sol: Solicitud,
    nuevoEstado: EstadoSolicitud,
    successMessage: string,
    overrideNota?: string
  ) => {
    setProcessingId(sol.id)
    try {
      const vehiculoId = getSelectedVehiculo(sol)
      const nota = (overrideNota ?? getSelectedNota(sol)).trim()

      const updates: Partial<Solicitud> = {
        estado: nuevoEstado,
        vehiculo_id: vehiculoId || undefined,
        conductor_id: user?.id || sol.conductor_id,
        notas_logistica: nota || undefined,
        updated_at: new Date().toISOString(),
      }

      LocalStore.updateSolicitud(sol.id, updates)

      if (isSupabaseConfigured) {
        const dbUpdates = {
          estado: nuevoEstado,
          vehiculo_id: vehiculoId || null,
          conductor_id: user?.id || sol.conductor_id || null,
          notas_logistica: nota || null,
          updated_at: new Date().toISOString(),
        }

        const { error } = await supabase
          .from('solicitudes')
          .update(dbUpdates)
          .eq('id', sol.id)

        if (error) throw error

        if (user?.id) {
          try {
            await supabase.from('auditoria').insert([{
              solicitud_id: sol.id,
              usuario_id: user.id,
              estado_anterior: sol.estado,
              estado_nuevo: nuevoEstado,
              nota: nota || null,
            }])
          } catch {
            // No bloquear el flujo si la política de auditoría aún no está aplicada
          }
        }
      }

      if (successMessage) {
        toast.success(successMessage)
      }
      refetch()
    } catch (err) {
      console.error(err)
      toast.error('No se pudo actualizar el estado de la solicitud')
      throw err
    } finally {
      setProcessingId(null)
    }
  }

  const handleNotificarNovedad = async (sol: Solicitud) => {
    const nota = getSelectedNota(sol).trim()
    const vehiculoId = getSelectedVehiculo(sol)
    if (!nota && vehiculoId === (sol.vehiculo_id ?? '')) {
      toast.info('Escribe una notificación o selecciona un vehículo para actualizar')
      return
    }
    await updateSolicitudEstado(sol, sol.estado, 'Notificación de estado enviada')
  }

  const handleFinalizarConActa = async (
    sol: Solicitud,
    params: {
      receptorNombre: string
      receptorDocumento: string
      observacionesEntrega: string
      firmaDataUrl?: string
    }
  ): Promise<ActaCompletionResult> => {
    const operadorNombre =
      user?.user_metadata?.full_name || user?.email || 'Operador Logístico'
    const numeroActa = buildActaNumero(sol.id)
    const actaData: ActaEntregaData = {
      numeroActa,
      solicitudId: sol.id,
      fechaHoraEntrega: new Date().toLocaleString('es-CO'),
      solicitanteNombre: sol.solicitante_nombre,
      solicitanteEmail: sol.solicitante_email,
      solicitanteCargo: sol.solicitante_cargo,
      origen: sol.origen,
      destino: sol.destino,
      tipoLabel: TIPO_LABELS[sol.tipo] || sol.tipo,
      insumos: sol.insumos,
      vehiculoTexto: getVehiculoTexto(sol),
      operadorNombre,
      receptorNombre: params.receptorNombre,
      receptorDocumento: params.receptorDocumento || undefined,
      observacionesEntrega: params.observacionesEntrega || undefined,
      firmaDataUrl: params.firmaDataUrl,
    }

    const resumenActa = `Acta ${numeroActa} · Recibido por: ${params.receptorNombre}${
      params.receptorDocumento ? ` (${params.receptorDocumento})` : ''
    }${params.observacionesEntrega ? ` · ${params.observacionesEntrega}` : ''}`

    // 1. Cerrar solicitud en base de datos y local
    await updateSolicitudEstado(sol, 'COMPLETADO', '', resumenActa)
    saveLocalActa(actaData)

    // 2. Generar PDF y subir respaldo a Supabase Storage + tabla adjuntos
    const { blob, base64, filename } = await generateActaPdf(actaData)
    const html = buildActaHtml(actaData)

    let emailSent = false
    let emailMessage: string | undefined

    if (isSupabaseConfigured) {
      const storagePath = `actas/${sol.id}/${Date.now()}-${filename}`
      const { error: uploadError } = await supabase.storage
        .from('adjuntos-solicitudes')
        .upload(storagePath, blob, { contentType: 'application/pdf' })

      if (!uploadError && user?.id) {
        await supabase.from('adjuntos').insert([{
          solicitud_id: sol.id,
          url: storagePath,
          tipo: 'acta',
          subido_por: user.id,
        }])
      }

      // 3. Intentar envío automático al correo del solicitante vía Edge Function
      try {
        const { data: fnData, error: fnError } = await supabase.functions.invoke('enviar-acta-entrega', {
          body: {
            acta: actaData,
            html,
            pdfBase64: base64,
            pdfFilename: filename,
          },
        })

        if (!fnError && fnData?.sent) {
          emailSent = true
          toast.success(`¡Servicio cerrado y Acta enviada a ${sol.solicitante_email}! ✅`)
        } else {
          emailMessage = fnData?.message || fnError?.message
          toast.success('¡Servicio completado y Acta PDF generada! ✅')
        }
      } catch {
        emailMessage = 'No se pudo contactar la función de correo automático.'
        toast.success('¡Servicio completado y Acta PDF generada! ✅')
      }
    } else {
      emailMessage = 'Modo demostración: puedes descargar el PDF o enviarlo desde tu app de correo.'
      toast.success('¡Servicio completado y Acta PDF generada! ✅')
    }

    return {
      acta: actaData,
      emailSent,
      emailMessage,
    }
  }

  const activeServices = asignaciones.filter(a => a.estado !== 'COMPLETADO' && a.estado !== 'CANCELADO')
  const pendingReceptionCount = activeServices.filter(a => a.estado === 'RECIBIDO').length
  const completedServices = asignaciones.filter(a => a.estado === 'COMPLETADO')

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header con vista optimizada para tablet/móvil */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-800 text-white rounded-2xl p-6 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
                <Car className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Portal del Operador</h1>
                <p className="text-xs text-blue-100">Recepción, notificación de estado y acta de entrega</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs uppercase font-semibold text-blue-200">
                {pendingReceptionCount > 0 ? `${pendingReceptionCount} por recibir` : 'Activos'}
              </span>
              <p className="text-2xl font-black">{activeServices.length}</p>
            </div>
          </div>
        </div>

        {/* Lista de Servicios Activos / Por Recepcionar */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">
            Solicitudes por Recepcionar y En Ruta
          </h2>

          {loading ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-gray-200 text-gray-400">
              Cargando solicitudes...
            </div>
          ) : activeServices.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-gray-300">
              <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-base font-semibold text-gray-800">¡Al día!</h3>
              <p className="text-xs text-gray-500 mt-1">
                No tienes solicitudes pendientes de recepción ni rutas activas.
              </p>
            </div>
          ) : (
            activeServices.map((sol) => {
              const badge = STATUS_BADGE_MAP[sol.estado]
              const isBusy = processingId === sol.id

              return (
                <div
                  key={sol.id}
                  className="bg-white rounded-2xl border-2 border-gray-200 shadow-sm overflow-hidden"
                >
                  {/* Cabecera del ticket */}
                  <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold border ${getPrioridadColor(sol.prioridad_manual ?? 5)}`}>
                        Prioridad {sol.prioridad_manual ?? 5}
                      </span>
                      <span className="text-xs font-semibold text-gray-700">
                        {TIPO_LABELS[sol.tipo]}
                      </span>
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badge.classes}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Contenido Operativo */}
                  <div className="p-5 space-y-4">
                    {/* Solicitante y fecha */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                      <span>
                        <strong className="text-gray-800">{sol.solicitante_nombre}</strong> · {sol.solicitante_cargo}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {sol.fecha_gestion}
                      </span>
                    </div>

                    {/* Ruta: Origen a Destino */}
                    <div className="space-y-2 bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                      <div className="flex items-start gap-2.5">
                        <div className="w-3 h-3 rounded-full bg-blue-600 mt-1 flex-shrink-0" />
                        <div>
                          <span className="text-2xs font-bold text-gray-400 uppercase">Origen / Recogida</span>
                          <p className="font-bold text-sm text-gray-900">{sol.origen}</p>
                        </div>
                      </div>
                      <div className="border-l-2 border-dashed border-blue-200 ml-1.5 h-3" />
                      <div className="flex items-start gap-2.5">
                        <MapPin className="w-3.5 h-3.5 text-red-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-2xs font-bold text-gray-400 uppercase">Destino / Entrega</span>
                          <p className="font-bold text-sm text-gray-900">{sol.destino}</p>
                        </div>
                      </div>
                    </div>

                    {/* Insumos / Observaciones del solicitante */}
                    {sol.insumos && (
                      <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs flex items-start gap-2">
                        <Package className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="font-bold text-gray-700">Insumos: </span>
                          <span className="text-gray-600">{sol.insumos}</span>
                        </div>
                      </div>
                    )}

                    {sol.observaciones_solicitante && (
                      <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs">
                        <span className="font-bold text-gray-700 block mb-0.5">Observaciones del solicitante:</span>
                        <p className="text-gray-600">{sol.observaciones_solicitante}</p>
                      </div>
                    )}

                    {/* Control de Frío si aplica */}
                    {sol.tipo === 'CARGA_BIOLOGICA' && (
                      <div className="p-3 bg-sky-50 rounded-xl border border-sky-200 text-xs space-y-1">
                        <p className="font-bold text-sky-900 flex items-center gap-1.5">
                          <Thermometer className="w-3.5 h-3.5" /> Cadena de Frío Activa
                        </p>
                        <p className="text-gray-700">Hora límite en Sede: <strong>{sol.hora_en_sede}</strong></p>
                        <p className="text-gray-700">Hora límite en Cava: <strong>{sol.hora_en_cava}</strong></p>
                      </div>
                    )}

                    {/* Controles de Recepción, Vehículo y Notificación */}
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
                      <div>
                        <label className="font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-blue-600" />
                          Vehículo utilizado (opcional)
                        </label>
                        <select
                          value={getSelectedVehiculo(sol)}
                          onChange={(e) => setVehiculosDraft(prev => ({ ...prev, [sol.id]: e.target.value }))}
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs"
                        >
                          <option value="">Sin vehículo asignado...</option>
                          {vehiculos.map(v => (
                            <option key={v.id} value={v.id}>
                              {v.tipo.toUpperCase()} - Placa: {v.placa}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                          Notificación / Novedad del estado
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: Solicitud recibida, recogiendo en portería, novedad en ruta..."
                          value={getSelectedNota(sol)}
                          onChange={(e) => setNotasDraft(prev => ({ ...prev, [sol.id]: e.target.value }))}
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    {/* Botones de Recepción y Cambio de Estado */}
                    <div className="space-y-2 pt-1">
                      {sol.estado === 'RECIBIDO' && (
                        <button
                          type="button"
                          onClick={() => updateSolicitudEstado(sol, 'EN_PROCESO', '¡Solicitud recepcionada! Estado notificado: EN PROCESO')}
                          disabled={isBusy}
                          className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold rounded-xl text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
                        >
                          <ClipboardCheck className="w-4 h-4" />
                          {isBusy ? 'Recepcionando...' : 'Confirmar Recepción (En Proceso)'}
                        </button>
                      )}

                      {sol.estado === 'EN_PROCESO' && (
                        <button
                          type="button"
                          onClick={() => updateSolicitudEstado(sol, 'EN_CAMINO', '¡Estado actualizado y notificado: EN CAMINO 📍!')}
                          disabled={isBusy}
                          className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold rounded-xl text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Navigation className="w-4 h-4" />
                          {isBusy ? 'Actualizando...' : 'Notificar: En Camino (Iniciar Ruta)'}
                        </button>
                      )}

                      {sol.estado === 'EN_CAMINO' && (
                        <button
                          type="button"
                          onClick={() => setActaTarget(sol)}
                          disabled={isBusy}
                          className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold rounded-xl text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle className="w-4 h-4" />
                          Finalizar y Generar Acta de Entrega
                        </button>
                      )}

                      {sol.estado !== 'RECIBIDO' && (
                        <button
                          type="button"
                          onClick={() => handleNotificarNovedad(sol)}
                          disabled={isBusy}
                          className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Actualizar Notificación / Vehículo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Historial de Completados */}
        {completedServices.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Completados ({completedServices.length})
            </h3>
            <div className="space-y-2">
              {completedServices.map(c => (
                <div
                  key={c.id}
                  className="bg-white p-3.5 rounded-xl border border-gray-200 flex items-center justify-between gap-2 text-xs text-gray-600"
                >
                  <div className="truncate">
                    <span className="font-semibold text-gray-800">{c.origen} → {c.destino}</span>
                    <p className="text-2xs text-gray-400">{TIPO_LABELS[c.tipo]}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadActaForSolicitud(c, TIPO_LABELS[c.tipo] || c.tipo)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-2xs font-semibold cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Acta PDF
                    </button>
                    <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                      <CheckCircle className="w-3.5 h-3.5" /> Completado
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {actaTarget && (
        <ActaEntregaModal
          solicitud={actaTarget}
          operadorNombre={user?.user_metadata?.full_name || user?.email || 'Operador Logístico'}
          vehiculoTexto={getVehiculoTexto(actaTarget)}
          initialNota={getSelectedNota(actaTarget)}
          onClose={() => setActaTarget(null)}
          onSubmitActa={(params) => handleFinalizarConActa(actaTarget, params)}
        />
      )}
    </AppLayout>
  )
}
