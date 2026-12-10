import { describe, expect, it } from 'vitest'
import { sanitizePdfText } from './actaEntrega'

describe('sanitizePdfText', () => {
  it('elimina emojis de TIPO_LABELS conservando tildes en español', () => {
    expect(sanitizePdfText('📦 Transporte General')).toBe('Transporte General')
    expect(sanitizePdfText('🧊 Carga Biológica / Vacunación')).toBe('Carga Biológica / Vacunación')
    expect(sanitizePdfText('🔄 Activos')).toBe('Activos')
  })

  it('normaliza espacios especiales, guiones y flechas para WinAnsi', () => {
    expect(sanitizePdfText('9/12/2026, 9:08:02\u202fp.\u202fm.')).toBe('9/12/2026, 9:08:02 p. m.')
    expect(sanitizePdfText('Bodega Principal → Centro — Entrega ✅')).toBe('Bodega Principal -> Centro - Entrega')
  })

  it('retorna cadena vacía cuando el texto es undefined o solo emojis', () => {
    expect(sanitizePdfText(undefined)).toBe('')
    expect(sanitizePdfText('📦📍✅')).toBe('')
  })
})
