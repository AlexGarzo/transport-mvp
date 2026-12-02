import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { FileCheck2, Mail, Download, Eraser, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react'
import { TIPO_LABELS } from '@/shared/utils/prioridad'
import type { Solicitud } from '@/shared/types/domain.types'
import {
  buildActaMailtoUrl,
  downloadActaPdf,
  type ActaEntregaData,
} from '../utils/actaEntrega'

export interface ActaCompletionResult {
  acta: ActaEntregaData
  emailSent: boolean
  emailMessage?: string
}

interface ActaEntregaModalProps {
  solicitud: Solicitud
  operadorNombre: string
  initialNota: string
  onClose: () => void
  onSubmitActa: (params: {
    receptorNombre: string
    receptorDocumento: string
    observacionesEntrega: string
    firmaDataUrl?: string
  }) => Promise<ActaCompletionResult>
}

export function ActaEntregaModal({
  solicitud,
  operadorNombre,
  initialNota,
  onClose,
  onSubmitActa,
}: ActaEntregaModalProps) {
  const [receptorNombre, setReceptorNombre] = useState('')
  const [receptorDocumento, setReceptorDocumento] = useState('')
  const [observacionesEntrega, setObservacionesEntrega] = useState(initialNota)
  const [hasSignature, setHasSignature] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [completedResult, setCompletedResult] = useState<ActaCompletionResult | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y } = getCanvasPoint(e)
    ctx.strokeStyle = '#111827'
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
    drawingRef.current = true
  }

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    const { x, y } = getCanvasPoint(e)
    ctx.lineTo(x, y)
    ctx.stroke()
    setHasSignature(true)
  }

  const handlePointerUp = () => {
    drawingRef.current = false
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!receptorNombre.trim()) return

    setSubmitting(true)
    try {
      const firmaDataUrl =
        hasSignature && canvasRef.current
          ? canvasRef.current.toDataURL('image/png')
          : undefined

      const result = await onSubmitActa({
        receptorNombre: receptorNombre.trim(),
        receptorDocumento: receptorDocumento.trim(),
        observacionesEntrega: observacionesEntrega.trim(),
        firmaDataUrl,
      })
      setCompletedResult(result)
    } catch {
      // El controlador padre ya notifica el error al usuario; mantenemos el modal abierto.
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                {completedResult ? 'Acta de Entrega Generada' : 'Acta de Entrega del Servicio'}
              </h3>
              <p className="text-2xs text-gray-500">
                Se enviará a: {solicitud.solicitante_email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!completedResult ? (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="bg-gray-50 rounded-xl p-3 space-y-1 border border-gray-200">
              <p><strong>Solicitante:</strong> {solicitud.solicitante_nombre} ({solicitud.solicitante_email})</p>
              <p><strong>Ruta:</strong> {solicitud.origen} → {solicitud.destino}</p>
              <p><strong>Tipo:</strong> {TIPO_LABELS[solicitud.tipo]}</p>
              <p><strong>Operador:</strong> {operadorNombre}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Nombre de quien recibe *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nombre completo del receptor"
                  value={receptorNombre}
                  onChange={(e) => setReceptorNombre(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Cédula / Cargo receptor
                </label>
                <input
                  type="text"
                  placeholder="Opcional (ej. CC 12345 / Auxiliar)"
                  value={receptorDocumento}
                  onChange={(e) => setReceptorDocumento(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Observaciones de entrega
              </label>
              <textarea
                rows={2}
                placeholder="Estado de los insumos, novedades o confirmación de recibido a satisfacción..."
                value={observacionesEntrega}
                onChange={(e) => setObservacionesEntrega(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-gray-700">
                  Firma digital de recibido (táctil / mouse)
                </label>
                <button
                  type="button"
                  onClick={clearSignature}
                  className="inline-flex items-center gap-1 text-2xs text-gray-500 hover:text-red-600 cursor-pointer"
                >
                  <Eraser className="w-3 h-3" />
                  Limpiar firma
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={440}
                height={150}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="w-full h-36 bg-white border-2 border-dashed border-gray-300 rounded-xl touch-none cursor-crosshair"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 border border-gray-300 rounded-xl font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || !receptorNombre.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generando Acta...
                  </>
                ) : (
                  <>
                    <FileCheck2 className="w-4 h-4" />
                    Finalizar y Enviar Acta
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-xs">
            <div className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
              completedResult.emailSent
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}>
              {completedResult.emailSent ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-bold">
                  {completedResult.emailSent
                    ? `¡Acta ${completedResult.acta.numeroActa} enviada al correo ${completedResult.acta.solicitanteEmail}!`
                    : `Servicio completado y Acta ${completedResult.acta.numeroActa} guardada.`}
                </p>
                {!completedResult.emailSent && (
                  <p className="text-2xs">
                    {completedResult.emailMessage ||
                      'El envío automático desde servidor aún no está activo. Puedes enviarla ahora con el botón de correo o descargar el PDF.'}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => downloadActaPdf(completedResult.acta)}
                className="flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Descargar Acta PDF
              </button>
              <a
                href={buildActaMailtoUrl(completedResult.acta)}
                className="flex items-center justify-center gap-2 py-2.5 px-4 border border-gray-300 hover:bg-gray-50 text-gray-800 rounded-xl font-semibold"
              >
                <Mail className="w-4 h-4 text-blue-600" />
                Enviar por App de Correo
              </a>
            </div>

            <div className="text-right pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
