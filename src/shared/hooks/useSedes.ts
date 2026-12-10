import { useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { DEFAULT_SEDES } from '@/shared/lib/mockData'
import type { Sede } from '@/shared/types/domain.types'

export function useSedes() {
  const [sedes, setSedes] = useState<Sede[]>(isSupabaseConfigured ? [] : DEFAULT_SEDES)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true

    async function fetchSedes() {
      try {
        const { data, error } = await supabase
          .from('sedes')
          .select('*')
          .eq('activa', true)
          .order('nombre')

        if (!active) return

        if (error || !data || data.length === 0) {
          setSedes(DEFAULT_SEDES)
        } else {
          setSedes(
            data.map((sede) =>
              sede.nombre.trim().toLowerCase() === 'espacio'
                ? { ...sede, nombre: 'Spazio' }
                : sede
            )
          )
        }
      } catch {
        if (active) setSedes(DEFAULT_SEDES)
      } finally {
        if (active) setLoading(false)
      }
    }

    void fetchSedes()

    return () => {
      active = false
    }
  }, [])

  return { sedes, loading }
}
