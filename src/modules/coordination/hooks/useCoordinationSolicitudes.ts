import { useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import { useSolicitudesSubscription } from '@/shared/hooks/useSolicitudesSubscription'
import type { Solicitud } from '@/shared/types/domain.types'

function sortLocalByPriority(): Solicitud[] {
  return LocalStore.getSolicitudes().sort(
    (a, b) => (a.prioridad_manual ?? 5) - (b.prioridad_manual ?? 5)
  )
}

async function fetchAllSolicitudes(): Promise<Solicitud[]> {
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .select('*, sedes(nombre), dependencias(nombre)')
      .order('prioridad_manual', { ascending: true })

    if (error) return sortLocalByPriority()
    return (data ?? []) as unknown as Solicitud[]
  } catch {
    return sortLocalByPriority()
  }
}

export function useCoordinationSolicitudes() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>(() =>
    isSupabaseConfigured ? [] : sortLocalByPriority()
  )
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSolicitudes(sortLocalByPriority())
      return
    }
    const items = await fetchAllSolicitudes()
    setSolicitudes(items)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    fetchAllSolicitudes().then((items) => {
      if (!active) return
      setSolicitudes(items)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  useSolicitudesSubscription('coordinacion-realtime', refresh)

  return { solicitudes, loading, refetch: refresh }
}
