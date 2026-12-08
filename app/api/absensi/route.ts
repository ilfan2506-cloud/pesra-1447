import { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  canAccessGroup,
} from "@/lib/api-auth";
import { supabaseServer } from "@/lib/supabaseServer";

const TANGGAL_LIBUR = ["2026-02-27", "2026-03-06", "2026-03-13"];
const STATUS_ABSENSI = ["hadir", "izin", "sakit", "alfa"];

type AttendanceRecord = {
  santri_id: number;
  tanggal: string;
  status: string;
  keterangan: string;
};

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

function isDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const params = request.nextUrl.searchParams;
  const groupId = parseId(params.get("kelompok_id"));
  const date = params.get("tanggal");
  const startDate = params.get("tanggal_mulai");
  const endDate = params.get("tanggal_selesai");

  if (
    !groupId ||
    !canAccessGroup(auth.session.role, groupId, auth.session.kelompok_id)
  ) {
    return NextResponse.json(
      { error: "Kelompok tidak valid atau tidak dapat diakses" },
      { status: groupId ? 403 : 400 },
    );
  }
  if (
    (date && (startDate || endDate)) ||
    (!date && (!startDate || !endDate)) ||
    (date && !isDateOnly(date)) ||
    (startDate && !isDateOnly(startDate)) ||
    (endDate && !isDateOnly(endDate)) ||
    (startDate && endDate && startDate > endDate)
  ) {
    return NextResponse.json(
      { error: "Tanggal absensi tidak valid" },
      { status: 400 },
    );
  }
  if (date && TANGGAL_LIBUR.includes(date)) {
    return NextResponse.json(
      { error: "Hari libur, absensi tidak tersedia" },
      { status: 409 },
    );
  }

  const { data: students, error: studentsError } = await supabaseServer
    .from("santri")
    .select("*")
    .eq("id_kelompok", groupId);
  if (studentsError) {
    return NextResponse.json({ error: studentsError.message }, { status: 500 });
  }

  const studentIds = (students ?? [])
    .map((student) => parseId(student.id))
    .filter((id): id is number => id !== null);
  if (studentIds.length === 0) {
    return NextResponse.json({ santri: students ?? [], absensi: [] });
  }

  let attendanceQuery = supabaseServer
    .from("absensi")
    .select("*")
    .in("santri_id", studentIds);
  if (date) {
    attendanceQuery = attendanceQuery.eq("tanggal", date);
  } else {
    attendanceQuery = attendanceQuery
      .gte("tanggal", startDate as string)
      .lte("tanggal", endDate as string);
  }

  const { data: attendance, error: attendanceError } = await attendanceQuery;
  if (attendanceError) {
    return NextResponse.json({ error: attendanceError.message }, { status: 500 });
  }

  return NextResponse.json({
    santri: students ?? [],
    absensi: attendance ?? [],
  });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }

  const payload = await readJson(request);
  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Request body tidak valid" }, { status: 400 });
  }

  const groupId = parseId(payload.kelompok_id);
  const date = payload.tanggal;
  if (
    !groupId ||
    typeof date !== "string" ||
    !isDateOnly(date) ||
    !Array.isArray(payload.records) ||
    payload.records.length === 0
  ) {
    return NextResponse.json(
      { error: "Data absensi tidak valid" },
      { status: 400 },
    );
  }
  if (!canAccessGroup(auth.session.role, groupId, auth.session.kelompok_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (TANGGAL_LIBUR.includes(date)) {
    return NextResponse.json(
      { error: "Hari libur, absensi tidak bisa disimpan" },
      { status: 409 },
    );
  }

  const records: AttendanceRecord[] = [];
  for (const rawRecord of payload.records) {
    if (!isRecord(rawRecord)) {
      return NextResponse.json(
        { error: "Data absensi tidak valid" },
        { status: 400 },
      );
    }
    const studentId = parseId(rawRecord.santri_id);
    if (
      !studentId ||
      typeof rawRecord.status !== "string" ||
      !STATUS_ABSENSI.includes(rawRecord.status) ||
      (rawRecord.keterangan !== undefined &&
        typeof rawRecord.keterangan !== "string")
    ) {
      return NextResponse.json(
        { error: "Status atau data santri tidak valid" },
        { status: 400 },
      );
    }
    records.push({
      santri_id: studentId,
      tanggal: date,
      status: rawRecord.status,
      keterangan:
        typeof rawRecord.keterangan === "string" ? rawRecord.keterangan : "",
    });
  }

  const studentIds = [...new Set(records.map((record) => record.santri_id))];
  if (studentIds.length !== records.length) {
    return NextResponse.json(
      { error: "Data santri absensi duplikat" },
      { status: 400 },
    );
  }

  const { data: students, error: studentError } = await supabaseServer
    .from("santri")
    .select("id")
    .eq("id_kelompok", groupId)
    .in("id", studentIds);
  if (studentError) {
    return NextResponse.json({ error: studentError.message }, { status: 500 });
  }
  if ((students ?? []).length !== studentIds.length) {
    return NextResponse.json(
      { error: "Sebagian santri tidak berada di kelompok yang dipilih" },
      { status: 403 },
    );
  }

  const { data, error } = await supabaseServer
    .from("absensi")
    .upsert(records, { onConflict: "santri_id,tanggal" })
    .select();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ saved: data?.length ?? records.length });
}
