import { useEffect } from 'react'
import { supabase, isSupabaseConfigured } from '@/shared/lib/supabase'

/**
 * Suscribe un callback a cambios locales y en tiempo real sobre la tabla solicitudes.
 */
export function useSolicitudesSubscription(channelName: string, onChange: () => void) {
  useEffect(() => {
    window.addEventListener('solicitudes-updated', onChange)

    if (!isSupabaseConfigured) {
      return () => {
        window.removeEventListener('solicitudes-updated', onChange)
      }
    }

    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes' }, onChange)
      .subscribe()

    return () => {
      window.removeEventListener('solicitudes-updated', onChange)
      supabase.removeChannel(channel)
    }
  }, [channelName, onChange])
}
