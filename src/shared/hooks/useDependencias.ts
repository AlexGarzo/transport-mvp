import { useEffect, useMemo, useState } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { DEFAULT_DEPENDENCIAS } from '@/shared/lib/mockData'
import type { Dependencia } from '@/shared/types/domain.types'

interface DependenciasState {
  sedeId: string | null
  items: Dependencia[]
}

export function useDependencias(sedeId: string | null) {
  const [resolved, setResolved] = useState<DependenciasState>({
    sedeId: null,
    items: [],
  })

  useEffect(() => {
    if (!sedeId || !isSupabaseConfigured) return

    let active = true

    async function fetchDeps(targetSedeId: string) {
      try {
        const { data, error } = await supabase
          .from('dependencias')
          .select('*')
          .eq('sede_id', targetSedeId)
          .eq('activa', true)
          .order('nombre')

        if (!active) return

        const items =
          error || !data || data.length === 0
            ? DEFAULT_DEPENDENCIAS.filter((d) => d.sede_id === targetSedeId)
            : data
        setResolved({ sedeId: targetSedeId, items })
      } catch {
        if (!active) return
        setResolved({
          sedeId: targetSedeId,
          items: DEFAULT_DEPENDENCIAS.filter((d) => d.sede_id === targetSedeId),
        })
      }
    }

    void fetchDeps(sedeId)

    return () => {
      active = false
    }
  }, [sedeId])

  const dependencias = useMemo(() => {
    if (!sedeId) return []
    if (!isSupabaseConfigured) {
      return DEFAULT_DEPENDENCIAS.filter((d) => d.sede_id === sedeId)
    }
    return resolved.sedeId === sedeId ? resolved.items : []
  }, [sedeId, resolved])

  const loading = Boolean(sedeId && isSupabaseConfigured && resolved.sedeId !== sedeId)

  return { dependencias, loading }
}
