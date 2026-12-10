import { useState, useMemo, type FormEvent } from 'react'
import { AppLayout } from '@/shared/components/AppLayout'
import { useCoordinationSolicitudes } from '../hooks/useCoordinationSolicitudes'
import { useSedes } from '@/shared/hooks/useSedes'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import { getErrorMessage } from '@/shared/lib/errors'
import { toast } from 'sonner'
import {
  LayoutDashboard,
  Truck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  XCircle,
  X,
} from 'lucide-react'
import { TIPO_LABELS, getPrioridadColor } from '@/shared/utils/prioridad'
import type { Solicitud } from '@/shared/types/domain.types'

export function CoordinationPage() {
  const { solicitudes, loading, refetch } = useCoordinationSolicitudes()
  const { sedes } = useSedes()

  const [selectedSede, setSelectedSede] = useState<string>('ALL')
  const [selectedEstado, setSelectedEstado] = useState<string>('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  const [cancelTarget, setCancelTarget] = useState<Solicitud | null>(null)
  const [cancelMotivo, setCancelMotivo] = useState('')
  const [canceling, setCanceling] = useState(false)

  const metrics = useMemo(() => ({
    pendientes: solicitudes.filter((s) => s.estado === 'RECIBIDO').length,
    enProceso: solicitudes.filter((s) => s.estado === 'EN_PROCESO' || s.estado === 'EN_CAMINO').length,
    completadas: solicitudes.filter((s) => s.estado === 'COMPLETADO').length,
    criticas: solicitudes.filter((s) => (s.prioridad_manual ?? 5) <= 2 && s.estado !== 'COMPLETADO').length,
  }), [solicitudes])

  const filteredSolicitudes = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return solicitudes.filter((s) => {
      if (selectedSede !== 'ALL' && s.sede_id !== selectedSede) return false
      if (selectedEstado !== 'ALL' && s.estado !== selectedEstado) return false
      if (!query) return true

      return (
        s.solicitante_nombre?.toLowerCase().includes(query) ||
        s.origen?.toLowerCase().includes(query) ||
        s.destino?.toLowerCase().includes(query) ||
        s.insumos?.toLowerCase().includes(query)
      )
    })
  }, [solicitudes, selectedSede, selectedEstado, searchTerm])

  const openCancelModal = (sol: Solicitud) => {
    setCancelTarget(sol)
    setCancelMotivo('')
  }

  const closeCancelModal = () => {
    if (canceling) return
    setCancelTarget(null)
    setCancelMotivo('')
  }

  const handleConfirmCancelar = async (e: FormEvent) => {
    e.preventDefault()
    if (!cancelTarget || !cancelMotivo.trim()) return

    const notaCancelacion = `CANCELADO: ${cancelMotivo.trim()}`
    setCanceling(true)
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('solicitudes')
          .update({
            estado: 'CANCELADO',
            notas_logistica: notaCancelacion,
          })
          .eq('id', cancelTarget.id)
          .select('id')

        if (error) throw error
        if (!data || data.length === 0) {
          throw new Error('No se encontraron permisos o la solicitud ya no está disponible.')
        }
      }

      LocalStore.updateSolicitud(cancelTarget.id, {
        estado: 'CANCELADO',
        notas_logistica: notaCancelacion,
      })

      toast.success('Solicitud cancelada')
      setCancelTarget(null)
      setCancelMotivo('')
      refetch()
    } catch (err) {
      toast.error('No se pudo cancelar la solicitud', {
        description: getErrorMessage(err, 'Verifica los permisos o la conexión con Supabase.'),
      })
    } finally {
      setCanceling(false)
    }
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <LayoutDashboard className="w-6 h-6 text-blue-600" />
              Panel de Coordinación Logística
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Monitoreo, priorización y seguimiento de solicitudes en tiempo real
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-blue-100 shadow-2xs flex items-center gap-3">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Por Recepcionar</p>
              <h4 className="text-xl font-bold text-gray-900">{metrics.pendientes}</h4>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-purple-100 shadow-2xs flex items-center gap-3">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">En Operación</p>
              <h4 className="text-xl font-bold text-gray-900">{metrics.enProceso}</h4>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-red-100 shadow-2xs flex items-center gap-3">
            <div className="p-3 bg-red-50 text-red-600 rounded-xl">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Prioridad Alta (1-2)</p>
              <h4 className="text-xl font-bold text-red-600">{metrics.criticas}</h4>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-emerald-100 shadow-2xs flex items-center gap-3">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Completados</p>
              <h4 className="text-xl font-bold text-gray-900">{metrics.completadas}</h4>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Buscar por solicitante, sedes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select
              value={selectedSede}
              onChange={(e) => setSelectedSede(e.target.value)}
              className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700"
            >
              <option value="ALL">Todas las Sedes</option>
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </select>

            <select
              value={selectedEstado}
              onChange={(e) => setSelectedEstado(e.target.value)}
              className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="RECIBIDO">Pendientes (Recibido)</option>
              <option value="EN_PROCESO">En Proceso</option>
              <option value="EN_CAMINO">En Camino</option>
              <option value="COMPLETADO">Completado</option>
              <option value="CANCELADO">Cancelado</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="bg-white p-12 rounded-2xl text-center text-gray-500 border border-gray-200">
            <Truck className="w-8 h-8 text-blue-600 animate-bounce mx-auto mb-2" />
            <p className="text-sm">Sincronizando tablero logístico...</p>
          </div>
        ) : filteredSolicitudes.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl text-center text-gray-400 border border-dashed border-gray-300">
            No se encontraron requerimientos con los filtros seleccionados.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Prioridad</th>
                    <th className="py-3 px-4">Solicitante / Área</th>
                    <th className="py-3 px-4">Tipo / Insumos</th>
                    <th className="py-3 px-4">Ruta (Origen → Destino)</th>
                    <th className="py-3 px-4">Fecha Gestión</th>
                    <th className="py-3 px-4">Estado / Notificación</th>
                    <th className="py-3 px-4 text-right">Cancelar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredSolicitudes.map((sol) => (
                    <tr key={sol.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold border ${getPrioridadColor(sol.prioridad_manual ?? 5)}`}>
                          P-{sol.prioridad_manual ?? sol.prioridad_sugerida ?? 5}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-900">{sol.solicitante_nombre}</p>
                        <p className="text-gray-400">{sol.solicitante_cargo}</p>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-gray-800">
                          {TIPO_LABELS[sol.tipo]}
                        </span>
                        {sol.insumos && (
                          <p className="text-gray-500 truncate max-w-xs">{sol.insumos}</p>
                        )}
                      </td>

                      <td className="py-3 px-4 text-gray-700">
                        <div className="flex items-center gap-1 font-medium">
                          <span>{sol.origen}</span>
                          <span className="text-gray-400">→</span>
                          <span>{sol.destino}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                        {sol.fecha_gestion}
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                          {sol.estado}
                        </span>
                        {sol.notas_logistica && (
                          <p className="text-2xs text-gray-500 mt-1 max-w-xs truncate" title={sol.notas_logistica}>
                            {sol.notas_logistica}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {sol.estado !== 'CANCELADO' && sol.estado !== 'COMPLETADO' && (
                          <button
                            type="button"
                            onClick={() => openCancelModal(sol)}
                            className="p-1 hover:text-red-600 text-gray-400 transition-colors cursor-pointer"
                            title="Cancelar solicitud"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {cancelTarget && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">Cancelar solicitud</h3>
              <button
                type="button"
                onClick={closeCancelModal}
                disabled={canceling}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancelar} className="space-y-4 text-xs">
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-1">
                <p><strong>Solicitante:</strong> {cancelTarget.solicitante_nombre}</p>
                <p><strong>Ruta:</strong> {cancelTarget.origen} → {cancelTarget.destino}</p>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Motivo de cancelación *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe brevemente el motivo de la cancelación..."
                  value={cancelMotivo}
                  onChange={(e) => setCancelMotivo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeCancelModal}
                  disabled={canceling}
                  className="px-4 py-2 border border-gray-300 rounded-xl font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  disabled={canceling || !cancelMotivo.trim()}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {canceling ? 'Cancelando...' : 'Confirmar cancelación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
