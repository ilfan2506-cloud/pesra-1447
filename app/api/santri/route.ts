import { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  canAccessGroup,
  getAllowedGroupIds,
} from "@/lib/api-auth";
import { supabaseServer } from "@/lib/supabaseServer";

const STATUSES_ANAK = [
  "",
  "reguler",
  "yatim",
  "piatu",
  "yatim_piatu",
  "tidak_mampu",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseId(value: unknown) {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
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

export async function GET(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const allowedGroupIds = getAllowedGroupIds(auth.session.role);
  if (allowedGroupIds === undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let query = supabaseServer
    .from("santri")
    .select("*, tb_kelompok(nama_kelompok)")
    .order("created_at", { ascending: false });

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
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const payload = await readJson(request);
  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Request body tidak valid" }, { status: 400 });
  }

  const stringFields = [
    "nama_lengkap",
    "tempat_lahir",
    "tanggal_lahir",
    "asal_sekolah",
    "tingkat",
    "kelas",
    "jk",
    "status_anak",
  ] as const;
  if (
    stringFields.some(
      (field) => field in payload && typeof payload[field] !== "string",
    )
  ) {
    return NextResponse.json(
      { error: "Data santri tidak valid" },
      { status: 400 },
    );
  }

  const namaLengkap =
    typeof payload.nama_lengkap === "string"
      ? payload.nama_lengkap.trim()
      : "";
  const groupId = parseId(payload.id_kelompok);
  const statusAnak =
    typeof payload.status_anak === "string" ? payload.status_anak : "";

  if (!namaLengkap || !groupId) {
    return NextResponse.json(
      { error: "Nama lengkap dan kelompok wajib diisi" },
      { status: 400 },
    );
  }
  if (!STATUSES_ANAK.includes(statusAnak)) {
    return NextResponse.json(
      { error: "Status anak tidak valid" },
      { status: 400 },
    );
  }
  if (!canAccessGroup(auth.session.role, groupId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const insertData = {
    nama_lengkap: namaLengkap,
    tempat_lahir: payload.tempat_lahir ?? "",
    tanggal_lahir: payload.tanggal_lahir ?? "",
    asal_sekolah: payload.asal_sekolah ?? "",
    tingkat: payload.tingkat ?? "",
    kelas: payload.kelas ?? "",
    jk: payload.jk ?? "",
    status_anak: statusAnak,
    id_kelompok: groupId,
    iuran: statusAnak === "reguler" ? 75000 : 0,
  };

  const { data, error } = await supabaseServer
    .from("santri")
    .insert(insertData)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Data santri gagal disimpan" },
      { status: 500 },
    );
  }

  return NextResponse.json(data, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const payload = await readJson(request);
  const rawIds = isRecord(payload) ? payload.ids : null;
  const ids = Array.isArray(rawIds) ? rawIds.map(parseId) : [];
  if (
    ids.length === 0 ||
    ids.some((id) => id === null) ||
    new Set(ids).size !== ids.length
  ) {
    return NextResponse.json(
      { error: "Daftar santri tidak valid" },
      { status: 400 },
    );
  }

  const allowedGroupIds = getAllowedGroupIds(auth.session.role);
  if (allowedGroupIds === undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const validIds = ids as number[];
  let accessibleRowsQuery = supabaseServer
    .from("santri")
    .select("id")
    .in("id", validIds);
  if (allowedGroupIds !== null) {
    accessibleRowsQuery = accessibleRowsQuery.in(
      "id_kelompok",
      [...allowedGroupIds],
    );
  }
  const { data: accessibleRows, error: accessError } =
    await accessibleRowsQuery;
  if (accessError) {
    return NextResponse.json({ error: accessError.message }, { status: 500 });
  }
  if ((accessibleRows ?? []).length !== validIds.length) {
    return NextResponse.json(
      { error: "Sebagian data santri tidak dapat diakses" },
      { status: 403 },
    );
  }

  let updateQuery = supabaseServer
    .from("santri")
    .update({ pembayaran_dikonfirmasi: true })
    .in("id", validIds);
  if (allowedGroupIds !== null) {
    updateQuery = updateQuery.in("id_kelompok", [...allowedGroupIds]);
  }

  const { error } = await updateQuery;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ updated: validIds.length });
}

export async function DELETE(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const payload = await readJson(request);
  const id = isRecord(payload) ? parseId(payload.id) : null;
  if (!id) {
    return NextResponse.json({ error: "ID santri tidak valid" }, { status: 400 });
  }

  const allowedGroupIds = getAllowedGroupIds(auth.session.role);
  if (allowedGroupIds === undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let deleteQuery = supabaseServer
    .from("santri")
    .delete()
    .eq("id", id)
    .select("id");
  if (allowedGroupIds !== null) {
    deleteQuery = deleteQuery.in("id_kelompok", [...allowedGroupIds]);
  }

  const { data, error } = await deleteQuery.maybeSingle();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Data santri tidak ditemukan atau tidak dapat diakses" },
      { status: 404 },
    );
  }

  return NextResponse.json({ deleted: data.id });
}
