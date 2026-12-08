import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

export async function GET(req: NextRequest) {
  const username = req.headers.get('x-username')?.trim()

  if (!username) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: userData, error: userError } = await supabaseServer
    .from('users')
    .select('role')
    .eq('username', username)
    .maybeSingle()

  if (userError) {
    return NextResponse.json({ error: userError.message }, { status: 500 })
  }

  if (!userData) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const role = userData.role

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