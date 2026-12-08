import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

export async function GET(req: NextRequest) {
  const role = req.headers.get('x-user-role') || ''

  let query = supabaseServer
    .from('santri')
    .select('*, tb_kelompok(nama_kelompok)')
    .order('created_at', { ascending: false })

  // KUNCI IDOR DI SERVER - Nggak bisa di-bypass dari browser
  if (role === 'instruktur_putra') {
    query = query.in('id_kelompok', [1, 2])
  } else if (role === 'instruktur_putri') {
    query = query.in('id_kelompok', [3, 4])
  }

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}