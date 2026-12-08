import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, getAllowedGroupIds } from "@/lib/api-auth";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const allowedGroupIds = getAllowedGroupIds(auth.session.role);
  if (allowedGroupIds === undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let query = supabaseServer.from("tb_kelompok").select("*");
  if (allowedGroupIds !== null) {
    query = query.in("id_kelompok", [...allowedGroupIds]);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
