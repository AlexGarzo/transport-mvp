import { z } from 'zod'

export const requestSchema = z.object({
  sede_id: z.string().min(1, 'Selecciona una sede'),
  dependencia_id: z.string().min(1, 'Selecciona una dependencia'),
  tipo: z.enum([
    'TRANSPORTE_GENERAL',
    'CARGA_BIOLOGICA',
    'DEVOLUCION_ACTIVOS',
  ] as const),
  insumos: z.string().optional(),
  destino: z.string(),
  fecha_gestion: z.string().min(1, 'Selecciona la fecha de gestión'),
  observaciones_solicitante: z.string().optional(),

  // Módulo condicional: Cadena de frío (CARGA_BIOLOGICA)
  hora_en_sede: z.string().optional(),
  hora_en_cava: z.string().optional(),

  // Módulo condicional: Colaborador retirado (DEVOLUCION_ACTIVOS)
  retirado_nombre: z.string().optional(),
  retirado_area: z.string().optional(),
  retirado_cargo: z.string().optional(),
}).superRefine((data, ctx) => {
  const destinoTrimmed = data.destino.trim()
  if (data.tipo === 'DEVOLUCION_ACTIVOS') {
    if (destinoTrimmed.length < 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['destino'],
        message: 'Ingresa la dirección de destino (mín. 3 caracteres)',
      })
    }
    if (!data.retirado_nombre?.trim())
      ctx.addIssue({ code: 'custom', path: ['retirado_nombre'], message: 'El nombre del colaborador es requerido' })
    if (!data.retirado_area?.trim())
      ctx.addIssue({ code: 'custom', path: ['retirado_area'], message: 'El área del colaborador es requerida' })
  } else if (!destinoTrimmed) {
    ctx.addIssue({
      code: 'custom',
      path: ['destino'],
      message: 'Selecciona una sede de destino',
    })
  }

  if (data.tipo === 'CARGA_BIOLOGICA') {
    if (!data.hora_en_sede?.trim())
      ctx.addIssue({ code: 'custom', path: ['hora_en_sede'], message: 'La hora en sede es requerida para carga biológica' })
    if (!data.hora_en_cava?.trim())
      ctx.addIssue({ code: 'custom', path: ['hora_en_cava'], message: 'La hora en cava es requerida para carga biológica' })
  }
})

export type RequestFormValues = z.infer<typeof requestSchema>
