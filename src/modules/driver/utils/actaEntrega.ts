import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import type { Solicitud } from '@/shared/types/domain.types'

export interface ActaEntregaData {
  numeroActa: string
  solicitudId: string
  fechaHoraEntrega: string
  solicitanteNombre: string
  solicitanteEmail: string
  solicitanteCargo: string
  origen: string
  destino: string
  tipoLabel: string
  insumos?: string
  operadorNombre: string
  receptorNombre: string
  receptorDocumento?: string
  observacionesEntrega?: string
  firmaDataUrl?: string
}

const ACTAS_STORAGE_KEY = 'transport_actas_v1'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function sanitizePdfText(value?: string): string {
  if (!value) return ''
  return value
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/→/g, '->')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildActaNumero(solicitudId: string): string {
  const shortId = solicitudId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase() || '0000'
  return `ACTA-${shortId}`
}

export function buildActaHtml(data: ActaEntregaData): string {
  const row = (label: string, value?: string) =>
    value
      ? `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#4b5563;font-weight:600;width:36%;font-size:13px;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#111827;font-size:13px;">${escapeHtml(value)}</td>
        </tr>`
      : ''

  const signatureHtml = data.firmaDataUrl
    ? `<div style="margin-top:20px;padding:12px;border:1px solid #d1d5db;border-radius:8px;background:#f9fafb;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#4b5563;">Firma de Recibido</p>
        <img src="${data.firmaDataUrl}" alt="Firma" style="max-height:110px;border-bottom:1px solid #9ca3af;display:block;" />
      </div>`
    : ''

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;background:#ffffff;">
    <div style="background:#1e40af;color:#ffffff;padding:20px 24px;">
      <h2 style="margin:0;font-size:18px;">Acta de Entrega — Transporte Corporativo</h2>
      <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">Comprobante oficial de finalización de servicio · ${escapeHtml(data.numeroActa)}</p>
    </div>
    <div style="padding:20px 24px;">
      <table style="width:100%;border-collapse:collapse;">
        ${row('Número de Acta', data.numeroActa)}
        ${row('Fecha y Hora de Entrega', data.fechaHoraEntrega)}
        ${row('Solicitante', `${data.solicitanteNombre} (${data.solicitanteCargo})`)}
        ${row('Correo Solicitante', data.solicitanteEmail)}
        ${row('Tipo de Solicitud', data.tipoLabel)}
        ${row('Origen', data.origen)}
        ${row('Destino', data.destino)}
        ${row('Insumos / Carga', data.insumos || 'No especificado')}
        ${row('Operador Responsable', data.operadorNombre)}
        ${row('Recibido por', data.receptorNombre)}
        ${row('Documento / Cargo Receptor', data.receptorDocumento)}
        ${row('Observaciones de Entrega', data.observacionesEntrega)}
      </table>
      ${signatureHtml}
      <p style="margin:20px 0 0;font-size:11px;color:#6b7280;text-align:center;">
        Generado automáticamente por el Sistema de Transporte Corporativo.
      </p>
    </div>
  </div>`.trim()
}

export async function generateActaPdf(
  data: ActaEntregaData
): Promise<{ blob: Blob; base64: string; filename: string }> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 16
  const contentWidth = pageWidth - margin * 2

  const safeNumeroActa = sanitizePdfText(data.numeroActa)
  const safeFechaHora = sanitizePdfText(data.fechaHoraEntrega)

  // Encabezado corporativo
  doc.setFillColor(30, 64, 175)
  doc.rect(0, 0, pageWidth, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text('ACTA DE ENTREGA - TRANSPORTE CORPORATIVO', margin, 14)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`${safeNumeroActa}   |   ${safeFechaHora}`, margin, 22)

  let y = 40
  doc.setTextColor(17, 24, 39)

  const addSectionTitle = (title: string) => {
    doc.setFillColor(239, 246, 255)
    doc.rect(margin, y, contentWidth, 7, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(30, 64, 175)
    doc.text(sanitizePdfText(title), margin + 3, y + 5)
    y += 11
    doc.setTextColor(17, 24, 39)
  }

  const addField = (label: string, value?: string) => {
    const cleanValue = sanitizePdfText(value)
    if (!cleanValue) return
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.text(`${sanitizePdfText(label)}:`, margin, y)
    doc.setFont('helvetica', 'normal')
    const lines = doc.splitTextToSize(cleanValue, contentWidth - 46) as string[]
    doc.text(lines, margin + 45, y)
    y += Math.max(6, lines.length * 5)
  }

  addSectionTitle('1. DATOS DE LA SOLICITUD')
  addField('Número de Acta', safeNumeroActa)
  addField('Solicitante', `${data.solicitanteNombre} (${data.solicitanteCargo})`)
  addField('Correo', data.solicitanteEmail)
  addField('Tipo de Servicio', data.tipoLabel)
  addField('Origen', data.origen)
  addField('Destino', data.destino)
  addField('Insumos / Carga', data.insumos || 'No especificado')

  y += 4
  addSectionTitle('2. EJECUCIÓN Y ENTREGA')
  addField('Operador', data.operadorNombre)
  addField('Recibido por', data.receptorNombre)
  addField('Documento / Cargo', data.receptorDocumento)
  addField('Fecha y Hora', safeFechaHora)
  addField('Observaciones', data.observacionesEntrega || 'Sin novedades')

  if (data.firmaDataUrl) {
    y += 6
    if (y > 235) {
      doc.addPage()
      y = 20
    }
    addSectionTitle('3. FIRMA DE RECIBIDO')
    doc.setDrawColor(209, 213, 219)
    doc.rect(margin, y, 80, 32)
    doc.addImage(data.firmaDataUrl, 'PNG', margin + 2, y + 2, 76, 28)
    y += 37
    doc.setFontSize(8.5)
    doc.setTextColor(107, 114, 128)
    doc.text(`Firmado por: ${sanitizePdfText(data.receptorNombre)}`, margin, y)
  }

  doc.setFontSize(8)
  doc.setTextColor(156, 163, 175)
  doc.text(
    'Documento generado por Sistema de Transporte Corporativo',
    pageWidth / 2,
    287,
    { align: 'center' }
  )

  const blob = doc.output('blob')
  const dataUri = doc.output('datauristring')
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : ''
  const filename = `${data.numeroActa}.pdf`

  return { blob, base64, filename }
}

export async function downloadActaPdf(data: ActaEntregaData): Promise<void> {
  const { blob, filename } = await generateActaPdf(data)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function buildActaMailtoUrl(data: ActaEntregaData): string {
  const subject = `Acta de Entrega ${data.numeroActa} - Servicio Completado`
  const lines = [
    `Hola ${data.solicitanteNombre},`,
    '',
    `Tu solicitud de transporte ha sido COMPLETADA. Adjunto el resumen del Acta de Entrega:`,
    '',
    `• Número de Acta: ${data.numeroActa}`,
    `• Fecha y hora de entrega: ${data.fechaHoraEntrega}`,
    `• Tipo: ${data.tipoLabel}`,
    `• Ruta: ${data.origen} -> ${data.destino}`,
    `• Insumos: ${data.insumos || 'No especificado'}`,
    `• Operador: ${data.operadorNombre}`,
    `• Recibido por: ${data.receptorNombre}${data.receptorDocumento ? ` (${data.receptorDocumento})` : ''}`,
    `• Observaciones: ${data.observacionesEntrega || 'Sin novedades'}`,
    '',
    `Sistema de Transporte Corporativo`,
  ]
  return `mailto:${encodeURIComponent(data.solicitanteEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

export function saveLocalActa(data: ActaEntregaData): void {
  try {
    const raw = localStorage.getItem(ACTAS_STORAGE_KEY)
    const current = raw ? (JSON.parse(raw) as Record<string, ActaEntregaData>) : {}
    current[data.solicitudId] = data
    localStorage.setItem(ACTAS_STORAGE_KEY, JSON.stringify(current))
  } catch {
    // ignore storage quota errors
  }
}

export function getLocalActa(solicitudId: string): ActaEntregaData | null {
  try {
    const raw = localStorage.getItem(ACTAS_STORAGE_KEY)
    if (!raw) return null
    const current = JSON.parse(raw) as Record<string, ActaEntregaData>
    return current[solicitudId] ?? null
  } catch {
    return null
  }
}

export async function downloadActaForSolicitud(
  solicitud: Solicitud,
  tipoLabel: string
): Promise<boolean> {
  if (isSupabaseConfigured) {
    try {
      const { data: adjuntosData } = await supabase
        .from('adjuntos')
        .select('url')
        .eq('solicitud_id', solicitud.id)
        .eq('tipo', 'acta')
        .order('created_at', { ascending: false })
        .limit(1)

      const storagePath = adjuntosData?.[0]?.url
      if (storagePath) {
        const { data: fileBlob, error: downloadError } = await supabase.storage
          .from('adjuntos-solicitudes')
          .download(storagePath)

        if (!downloadError && fileBlob) {
          const url = URL.createObjectURL(fileBlob)
          const link = document.createElement('a')
          link.href = url
          link.download = `${buildActaNumero(solicitud.id)}.pdf`
          document.body.appendChild(link)
          link.click()
          link.remove()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
          return true
        }
      }
    } catch {
      // fallback a acta local
    }
  }

  const localActa = getLocalActa(solicitud.id)
  if (localActa) {
    await downloadActaPdf(localActa)
    return true
  }

  // Fallback desde los datos de la solicitud completada si no hay archivo previo
  const fallbackActa: ActaEntregaData = {
    numeroActa: buildActaNumero(solicitud.id),
    solicitudId: solicitud.id,
    fechaHoraEntrega: new Date(solicitud.updated_at || solicitud.created_at).toLocaleString('es-CO'),
    solicitanteNombre: solicitud.solicitante_nombre,
    solicitanteEmail: solicitud.solicitante_email,
    solicitanteCargo: solicitud.solicitante_cargo,
    origen: solicitud.origen,
    destino: solicitud.destino,
    tipoLabel,
    insumos: solicitud.insumos,
    operadorNombre: 'Operador Logístico',
    receptorNombre: 'Registrado en sistema',
    observacionesEntrega: solicitud.notas_logistica,
  }
  await downloadActaPdf(fallbackActa)
  return true
}
