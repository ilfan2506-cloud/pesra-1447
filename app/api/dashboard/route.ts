import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, getAllowedGroupIds } from "@/lib/api-auth";
import { supabaseServer } from "@/lib/supabaseServer";

type AttendanceRow = {
  tanggal: string;
  status: string;
};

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
    return NextResponse.json({
      groupCount: 0,
      attendanceCount: 0,
      chartDays: [],
    });
  }

  let studentsQuery = supabaseServer.from("santri").select("id");
  let groupsQuery = supabaseServer
    .from("tb_kelompok")
    .select("*", { count: "exact", head: true });

  if (allowedGroupIds !== null) {
    studentsQuery = studentsQuery.in("id_kelompok", [...allowedGroupIds]);
    groupsQuery = groupsQuery.in("id_kelompok", [...allowedGroupIds]);
  }

  const [studentsResult, groupsResult] = await Promise.all([
    studentsQuery,
    groupsQuery,
  ]);
  if (studentsResult.error) {
    return NextResponse.json(
      { error: studentsResult.error.message },
      { status: 500 },
    );
  }
  if (groupsResult.error) {
    return NextResponse.json(
      { error: groupsResult.error.message },
      { status: 500 },
    );
  }

  const studentIds = (studentsResult.data ?? []).map((student) => student.id);
  if (studentIds.length === 0) {
    return NextResponse.json({
      groupCount: groupsResult.count ?? 0,
      attendanceCount: 0,
      chartDays: [],
    });
  }

  const { data: attendance, count, error } = await supabaseServer
    .from("absensi")
    .select("tanggal,status", { count: "exact" })
    .in("santri_id", studentIds);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const byDate = new Map<string, { total: number; hadir: number }>();
  for (const row of (attendance ?? []) as AttendanceRow[]) {
    const daily = byDate.get(row.tanggal) ?? { total: 0, hadir: 0 };
    daily.total += 1;
    if (row.status.toLowerCase() === "hadir") {
      daily.hadir += 1;
    }
    byDate.set(row.tanggal, daily);
  }

  const chartDays = Array.from(byDate.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .slice(-7)
    .map(([date, daily]) => ({
      date,
      percentage: Math.round((daily.hadir / daily.total) * 100),
    }));

  return NextResponse.json({
    groupCount: groupsResult.count ?? 0,
    attendanceCount: count ?? 0,
    chartDays,
  });
}
