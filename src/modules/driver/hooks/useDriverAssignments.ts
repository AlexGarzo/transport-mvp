import { useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import { getErrorMessage } from '@/shared/lib/errors'
import { useSolicitudesSubscription } from '@/shared/hooks/useSolicitudesSubscription'
import type { Solicitud } from '@/shared/types/domain.types'

const DRIVER_VISIBLE_STATES = ['RECIBIDO', 'EN_PROCESO', 'EN_CAMINO', 'COMPLETADO']

interface DriverQueryResult {
  items: Solicitud[]
  errorMessage: string | null
}

function getLocalDriverItems(): Solicitud[] {
  return LocalStore.getSolicitudes()
    .filter((s) => DRIVER_VISIBLE_STATES.includes(s.estado))
    .sort((a, b) => (a.prioridad_manual ?? 5) - (b.prioridad_manual ?? 5))
}

function formatDriverFetchError(err: unknown): string {
  const msg = getErrorMessage(err, 'No se pudieron consultar las solicitudes en Supabase.')
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : ''
  if (code === '42501' || /permission denied/i.test(msg)) {
    return `${msg} — Ejecuta el script 014_grant_table_permissions.sql (GRANTs y RLS) en Supabase -> SQL Editor.`
  }
  return msg
}

async function fetchRemoteAssignments(): Promise<DriverQueryResult> {
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .select('*, sedes(nombre)')
      .in('estado', DRIVER_VISIBLE_STATES)
      .order('prioridad_manual', { ascending: true })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error cargando solicitudes de operador:', error)
      return { items: [], errorMessage: formatDriverFetchError(error) }
    }

    return { items: (data ?? []) as unknown as Solicitud[], errorMessage: null }
  } catch (err) {
    console.error('Error de red cargando solicitudes de operador:', err)
    return {
      items: [],
      errorMessage: getErrorMessage(err, 'No se pudo conectar con Supabase para cargar las solicitudes.'),
    }
  }
}

export function useDriverAssignments() {
  const [asignaciones, setAsignaciones] = useState<Solicitud[]>(() =>
    isSupabaseConfigured ? [] : getLocalDriverItems()
  )
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setAsignaciones(getLocalDriverItems())
      setErrorMessage(null)
      return
    }
    const result = await fetchRemoteAssignments()
    setAsignaciones(result.items)
    setErrorMessage(result.errorMessage)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    fetchRemoteAssignments().then((result) => {
      if (!active) return
      setAsignaciones(result.items)
      setErrorMessage(result.errorMessage)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  useSolicitudesSubscription('conductor-realtime', refresh)

  return { asignaciones, loading, errorMessage, refetch: refresh }
}
