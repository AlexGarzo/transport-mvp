import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ActaPayload {
  numeroActa: string
  solicitudId: string
  solicitanteEmail: string
  solicitanteNombre: string
  origen: string
  destino: string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ sent: false, reason: 'unauthorized', message: 'Falta token de autorización' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return new Response(
        JSON.stringify({ sent: false, reason: 'unauthorized', message: 'Sesión inválida' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { acta, html, pdfBase64, pdfFilename } = (await req.json()) as {
      acta?: ActaPayload
      html?: string
      pdfBase64?: string
      pdfFilename?: string
    }

    if (!acta?.solicitanteEmail || !html) {
      return new Response(
        JSON.stringify({ sent: false, reason: 'invalid_payload', message: 'Faltan datos del acta o correo' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    const emailFrom = Deno.env.get('EMAIL_FROM') || 'Transporte Corporativo <onboarding@resend.dev>'

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: 'missing_resend_key',
          message: 'RESEND_API_KEY no está configurada en Supabase Secrets.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const emailBody: Record<string, unknown> = {
      from: emailFrom,
      to: [acta.solicitanteEmail],
      subject: `Acta de Entrega ${acta.numeroActa} — Servicio Completado (${acta.origen} → ${acta.destino})`,
      html,
    }

    if (pdfBase64 && pdfFilename) {
      emailBody.attachments = [
        {
          filename: pdfFilename,
          content: pdfBase64,
        },
      ]
    }

    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(emailBody),
    })

    const resendJson = await resendResponse.json()
    if (!resendResponse.ok) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: 'provider_error',
          message: resendJson?.message || 'El proveedor de correo rechazó el envío.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ sent: true, id: resendJson?.id }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({
        sent: false,
        reason: 'internal_error',
        message: err instanceof Error ? err.message : 'Error inesperado al enviar correo',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
