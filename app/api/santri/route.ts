import { NextRequest, NextResponse } from 'next/server'
import { verifySession } from '@/lib/session'
import { supabaseServer } from '@/lib/supabaseServer'

export async function GET(req: NextRequest) {
  let session

  try {
    session = verifySession(req.cookies.get('pesra_session')?.value)
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Gagal memverifikasi session',
      },
      { status: 500 },
    )
  }

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const role = session.role

  let query = supabaseServer
    .from('santri')
    .select('*, tb_kelompok(nama_kelompok)')
    .order('created_at', { ascending: false })

  if (role === 'instruktur_putra') {
    query = query.in('id_kelompok', [1, 2])
  } else if (role === 'instruktur_putri') {
    query = query.in('id_kelompok', [3, 4])
  } else if (!['admin', 'ketua', 'bendahara'].includes(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}