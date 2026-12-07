import { useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'
import { LocalStore } from '@/shared/lib/store'
import type { Solicitud } from '@/shared/types/domain.types'

const DRIVER_VISIBLE_STATES = ['RECIBIDO', 'EN_PROCESO', 'EN_CAMINO', 'COMPLETADO']

function formatDriverFetchError(error: { code?: string; message?: string }): string {
  const msg = error.message || 'No se pudieron consultar las solicitudes en Supabase.'
  if (error.code === '42501' || /permission denied/i.test(msg)) {
    return `${msg} — Ejecuta el script 014_grant_table_permissions.sql (GRANTs y RLS) en Supabase -> SQL Editor.`
  }
  return msg
}

export function useDriverAssignments() {
  const [asignaciones, setAsignaciones] = useState<Solicitud[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const fetchAsignaciones = useCallback(async () => {
    if (!isSupabaseConfigured) {
      const local = LocalStore.getSolicitudes()
      const filtered = local
        .filter(s => DRIVER_VISIBLE_STATES.includes(s.estado))
        .sort((a, b) => (a.prioridad_manual ?? 5) - (b.prioridad_manual ?? 5))
      setAsignaciones(filtered)
      setErrorMessage(null)
      setLoading(false)
      return
    }

    try {
      const { data, error } = await supabase
        .from('solicitudes')
        .select('*, sedes(nombre)')
        .in('estado', DRIVER_VISIBLE_STATES)
        .order('prioridad_manual', { ascending: true })
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error cargando solicitudes de operador:', error)
        setErrorMessage(formatDriverFetchError(error))
        setAsignaciones([])
      } else {
        setErrorMessage(null)
        setAsignaciones((data ?? []) as unknown as Solicitud[])
      }
    } catch (err) {
      console.error('Error de red cargando solicitudes de operador:', err)
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Supabase para cargar las solicitudes.'
      )
      setAsignaciones([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAsignaciones()

    const handleUpdate = () => fetchAsignaciones()
    window.addEventListener('solicitudes-updated', handleUpdate)

    if (!isSupabaseConfigured) {
      return () => {
        window.removeEventListener('solicitudes-updated', handleUpdate)
      }
    }

    const channel = supabase
      .channel('conductor-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes' }, () => {
        fetchAsignaciones()
      })
      .subscribe()

    return () => {
      window.removeEventListener('solicitudes-updated', handleUpdate)
      supabase.removeChannel(channel)
    }
  }, [fetchAsignaciones])

  return { asignaciones, loading, errorMessage, refetch: fetchAsignaciones }
}
