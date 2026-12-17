import { NextRequest, NextResponse } from 'next/server'
import { getBackendUrl } from '@/lib/auth/session-cookies'

/** Lien d'activation expiré : le backend renvoie un lien aux coordonnées de l'invitation. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || typeof (body as { token?: unknown }).token !== 'string') {
    return NextResponse.json({ message: 'Lien d’activation manquant' }, { status: 400 })
  }

  let upstream: Response
  try {
    upstream = await fetch(`${getBackendUrl()}/api/v1/auth/invitation/renew`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: (body as { token: string }).token }),
    })
  } catch {
    return NextResponse.json({ message: 'Backend indisponible' }, { status: 502 })
  }

  const data = await upstream.json().catch(() => ({}))
  return NextResponse.json(data, { status: upstream.status })
}
