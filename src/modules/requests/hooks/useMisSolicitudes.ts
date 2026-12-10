import { useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import { useSolicitudesSubscription } from '@/shared/hooks/useSolicitudesSubscription'
import type { Solicitud } from '@/shared/types/domain.types'

async function fetchUserSolicitudes(): Promise<Solicitud[]> {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const { data, error } = await supabase
      .from('solicitudes')
      .select('*, sedes(nombre), dependencias(nombre)')
      .eq('solicitante_id', user.id)
      .order('created_at', { ascending: false })

    if (error) return LocalStore.getSolicitudes()
    return (data ?? []) as unknown as Solicitud[]
  } catch {
    return LocalStore.getSolicitudes()
  }
}

export function useMisSolicitudes() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>(() =>
    isSupabaseConfigured ? [] : LocalStore.getSolicitudes()
  )
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSolicitudes(LocalStore.getSolicitudes())
      return
    }
    const items = await fetchUserSolicitudes()
    setSolicitudes(items)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    fetchUserSolicitudes().then((items) => {
      if (!active) return
      setSolicitudes(items)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  useSolicitudesSubscription('mis-solicitudes', refresh)

  return { solicitudes, loading, refetch: refresh }
}
