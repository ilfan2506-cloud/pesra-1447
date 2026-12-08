// Ini buat SERVER DOANG, jangan pernah di-import di file yang ada "use client"
import { createClient } from '@supabase/supabase-js'

export const supabaseServer = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // yang sb_secret_... TANPA NEXT_PUBLIC
)