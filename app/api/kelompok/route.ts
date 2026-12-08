import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, getAllowedGroupIds } from "@/lib/api-auth";
import { supabaseServer } from "@/lib/supabaseServer";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseGroupId(value: unknown) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  return null;
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function adminOnlyResponse() {
  return NextResponse.json(
    { error: "Akses khusus admin" },
    { status: 403 },
  );
}

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const allowedGroupIds = getAllowedGroupIds(
    auth.session.role,
    auth.session.kelompok_id,
  );
  if (allowedGroupIds === undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (allowedGroupIds !== null && allowedGroupIds.length === 0) {
    return NextResponse.json([]);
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

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const payload = await readJson(request);
  const name =
    isRecord(payload) && typeof payload.nama_kelompok === "string"
      ? payload.nama_kelompok.trim()
      : "";
  if (!name) {
    return NextResponse.json(
      { error: "Nama kelompok wajib diisi" },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseServer
    .from("tb_kelompok")
    .insert({ nama_kelompok: name })
    .select("*")
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Kelompok gagal ditambahkan" },
      { status: 500 },
    );
  }

  return NextResponse.json(data, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const payload = await readJson(request);
  if (!isRecord(payload)) {
    return NextResponse.json(
      { error: "Request body tidak valid" },
      { status: 400 },
    );
  }

  const id = parseGroupId(payload.id);
  const name =
    typeof payload.nama_kelompok === "string"
      ? payload.nama_kelompok.trim()
      : "";
  if (!id || !name) {
    return NextResponse.json(
      { error: "ID dan nama kelompok wajib diisi" },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseServer
    .from("tb_kelompok")
    .update({ nama_kelompok: name })
    .eq("id_kelompok", id)
    .select("*")
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Kelompok tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json(data);
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const payload = await readJson(request);
  const id = isRecord(payload) ? parseGroupId(payload.id) : null;
  if (!id) {
    return NextResponse.json(
      { error: "ID kelompok tidak valid" },
      { status: 400 },
    );
  }

  const { count, error: studentsError } = await supabaseServer
    .from("santri")
    .select("id", { count: "exact", head: true })
    .eq("id_kelompok", id);
  if (studentsError) {
    return NextResponse.json(
      { error: studentsError.message },
      { status: 500 },
    );
  }
  if ((count ?? 0) > 0) {
    return NextResponse.json(
      { error: "Kelompok masih memiliki santri terdaftar" },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseServer
    .from("tb_kelompok")
    .delete()
    .eq("id_kelompok", id)
    .select("id_kelompok")
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Kelompok tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json({ deleted: data.id_kelompok });
}
