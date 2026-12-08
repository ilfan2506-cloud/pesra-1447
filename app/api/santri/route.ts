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

export async function PUT(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return NextResponse.json(
      { error: "Hanya admin yang diizinkan" },
      { status: 403 },
    );
  }

  const payload = await readJson(request);
  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Request body tidak valid" }, { status: 400 });
  }

  const id = parseId(payload.id);
  if (!id) {
    return NextResponse.json({ error: "ID santri tidak valid" }, { status: 400 });
  }

  const updateData: Record<string, string | number | boolean> = {};
  const editableTextFields = [
    "nama_lengkap",
    "tempat_lahir",
    "tanggal_lahir",
    "asal_sekolah",
    "tingkat",
    "kelas",
    "jk",
    "status_anak",
  ] as const;

  for (const field of editableTextFields) {
    if (!(field in payload)) {
      continue;
    }
    if (typeof payload[field] !== "string") {
      return NextResponse.json(
        { error: `Kolom ${field} tidak valid` },
        { status: 400 },
      );
    }
    updateData[field] =
      field === "nama_lengkap" ? payload[field].trim() : payload[field];
  }

  if (
    "nama_lengkap" in updateData &&
    typeof updateData.nama_lengkap === "string" &&
    !updateData.nama_lengkap
  ) {
    return NextResponse.json(
      { error: "Nama lengkap wajib diisi" },
      { status: 400 },
    );
  }
  if (
    "status_anak" in updateData &&
    (typeof updateData.status_anak !== "string" ||
      !STATUSES_ANAK.includes(updateData.status_anak) ||
      !updateData.status_anak)
  ) {
    return NextResponse.json(
      { error: "Status anak tidak valid" },
      { status: 400 },
    );
  }
  if (
    "jk" in updateData &&
    updateData.jk !== "" &&
    updateData.jk !== "Laki-laki" &&
    updateData.jk !== "Perempuan"
  ) {
    return NextResponse.json(
      { error: "Jenis kelamin tidak valid" },
      { status: 400 },
    );
  }
  if (
    "tingkat" in updateData &&
    updateData.tingkat !== "" &&
    updateData.tingkat !== "sd" &&
    updateData.tingkat !== "smp"
  ) {
    return NextResponse.json(
      { error: "Tingkat tidak valid" },
      { status: 400 },
    );
  }

  if ("id_kelompok" in payload) {
    const groupId = parseId(payload.id_kelompok);
    if (!groupId) {
      return NextResponse.json(
        { error: "Kelompok tidak valid" },
        { status: 400 },
      );
    }
    updateData.id_kelompok = groupId;
  }
  if ("pembayaran_dikonfirmasi" in payload) {
    if (typeof payload.pembayaran_dikonfirmasi !== "boolean") {
      return NextResponse.json(
        { error: "Status pembayaran tidak valid" },
        { status: 400 },
      );
    }
    updateData.pembayaran_dikonfirmasi =
      payload.pembayaran_dikonfirmasi;
  }
  if ("status_anak" in updateData) {
    updateData.iuran = updateData.status_anak === "reguler" ? 75000 : 0;
  }
  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      { error: "Tidak ada data yang diperbarui" },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseServer
    .from("santri")
    .update(updateData)
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Data santri tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json(data);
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
  if (auth.session.role !== "admin") {
    return NextResponse.json(
      { error: "Hanya admin yang diizinkan" },
      { status: 403 },
    );
  }

  const payload = await readJson(request);
  const id = isRecord(payload) ? parseId(payload.id) : null;
  if (!id) {
    return NextResponse.json({ error: "ID santri tidak valid" }, { status: 400 });
  }

  const { data: student, error: studentError } = await supabaseServer
    .from("santri")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (studentError) {
    return NextResponse.json({ error: studentError.message }, { status: 500 });
  }
  if (!student) {
    return NextResponse.json(
      { error: "Data santri tidak ditemukan" },
      { status: 404 },
    );
  }

  const { error: attendanceError } = await supabaseServer
    .from("absensi")
    .delete()
    .eq("santri_id", id);
  if (attendanceError) {
    return NextResponse.json(
      { error: attendanceError.message },
      { status: 500 },
    );
  }

  const { data, error } = await supabaseServer
    .from("santri")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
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
