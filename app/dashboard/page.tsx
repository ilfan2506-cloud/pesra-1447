"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Layout from "@/app/components/Layout";
import { supabase } from "@/lib/supabase";

type DashboardUser = {
  nama_lengkap: string;
  role: string;
};

type Santri = {
  id: number;
  nama_lengkap: string;
  tingkat: string | null;
  kelas: string | null;
  id_kelompok: number;
  iuran: number | null;
  tb_kelompok: { nama_kelompok: string } | null;
};

type ChartDay = {
  date: string;
  percentage: number;
};

type AttendanceRow = {
  tanggal: string;
  status: string;
};

const iconPaths: Record<string, string> = {
  users:
    "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87M14 3.13a4 4 0 0 1 0 7.75M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  groups:
    "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87M14 3.13a4 4 0 0 1 0 7.75M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  book:
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z",
  wallet:
    "M20 8V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15v3m0-4h-5a3 3 0 0 0 0 6h5v-6Zm0 6v5a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6",
};

function StatIcon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [santri, setSantri] = useState<Santri[]>([]);
  const [groupCount, setGroupCount] = useState<number | null>(null);
  const [attendanceCount, setAttendanceCount] = useState<number | null>(null);
  const [chartDays, setChartDays] = useState<ChartDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isActive = true;

    async function loadUser() {
      await Promise.resolve();

      if (!isActive) {
        return;
      }

      const storedUser = localStorage.getItem("pesra_user");
      if (!storedUser) {
        router.replace("/login");
        return;
      }

      try {
        const parsedUser: unknown = JSON.parse(storedUser);
        if (
          typeof parsedUser === "object" &&
          parsedUser !== null &&
          "nama_lengkap" in parsedUser &&
          typeof parsedUser.nama_lengkap === "string" &&
          "role" in parsedUser &&
          typeof parsedUser.role === "string"
        ) {
          setUser({
            nama_lengkap: parsedUser.nama_lengkap,
            role: parsedUser.role,
          });
        } else {
          router.replace("/login");
        }
      } catch {
        router.replace("/login");
      }
    }

    void loadUser();

    return () => {
      isActive = false;
    };
  }, [router]);

  useEffect(() => {
    if (!user) {
      return;
    }

    let isActive = true;

    async function loadDashboard() {
      setIsLoading(true);
      setPageError("");

      try {
        const [santriResponse, groupsResult] = await Promise.all([
          fetch("/api/santri", {
            headers: {
              "x-username": localStorage.getItem("username") ?? "",
            },
          }),
          supabase
            .from("tb_kelompok")
            .select("*", { count: "exact", head: true }),
        ]);

        if (!santriResponse.ok) {
          const errorBody: unknown = await santriResponse.json();
          const message =
            typeof errorBody === "object" &&
            errorBody !== null &&
            "error" in errorBody &&
            typeof errorBody.error === "string"
              ? errorBody.error
              : "Gagal memuat data santri.";
          throw new Error(message);
        }

        const students = (await santriResponse.json()) as Santri[];
        if (!isActive) {
          return;
        }

        setSantri(students);
        if (groupsResult.error) {
          console.error(groupsResult.error);
          setGroupCount(null);
          setPageError(groupsResult.error.message);
        } else {
          setGroupCount(groupsResult.count ?? 0);
        }

        if (students.length > 0) {
          const { data: attendanceData, error: attendanceError, count } =
            await supabase
              .from("absensi")
              .select("tanggal,status", { count: "exact" })
              .in(
                "santri_id",
                students.map((student) => student.id),
              );

          if (!isActive) {
            return;
          }

          if (attendanceError) {
            console.error(attendanceError);
            setAttendanceCount(null);
            setPageError((current) =>
              [current, attendanceError.message].filter(Boolean).join(" "),
            );
          } else {
            setAttendanceCount(count ?? 0);
            const byDate = new Map<string, { total: number; hadir: number }>();

            for (const row of (attendanceData ?? []) as AttendanceRow[]) {
              const daily = byDate.get(row.tanggal) ?? { total: 0, hadir: 0 };
              daily.total += 1;
              if (row.status.toLowerCase() === "hadir") {
                daily.hadir += 1;
              }
              byDate.set(row.tanggal, daily);
            }

            setChartDays(
              Array.from(byDate.entries())
                .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
                .slice(-7)
                .map(([date, daily]) => ({
                  date,
                  percentage: Math.round((daily.hadir / daily.total) * 100),
                })),
            );
          }
        } else {
          setAttendanceCount(0);
          setChartDays([]);
        }
      } catch (error) {
        if (isActive) {
          console.error(error);
          setPageError(
            error instanceof Error ? error.message : "Gagal memuat dashboard.",
          );
          setSantri([]);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isActive = false;
    };
  }, [user]);

  const totalIuran = useMemo(
    () => santri.reduce((sum, student) => sum + (student.iuran ?? 0), 0),
    [santri],
  );

  if (!user) {
    return null;
  }

  const stats = [
    { label: "Total Santri", value: isLoading ? "…" : santri.length, icon: "users" },
    { label: "Total Kelompok", value: groupCount ?? "—", icon: "groups" },
    { label: "Absensi Tercatat", value: attendanceCount ?? "—", icon: "book" },
    {
      label: "Total Iuran",
      value: `Rp ${totalIuran.toLocaleString("id-ID")}`,
      icon: "wallet",
    },
  ];

  return (
    <Layout role={user.role} userName={user.nama_lengkap}>
      <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-700 p-6 text-white shadow-xl shadow-emerald-950/15 sm:p-9">
          <div
            aria-hidden="true"
            className="absolute -right-10 -top-16 h-64 w-64 rounded-full border-[28px] border-white/5"
          />
          <div className="relative max-w-3xl">
            <p className="font-serif text-lg text-amber-300" lang="ar">
              ﷽
            </p>
            <p className="mt-4 text-sm font-bold uppercase tracking-[0.18em] text-emerald-100">
              Assalamualaikum
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Selamat datang, {user.nama_lengkap}
            </h1>
            <p className="mt-3 max-w-xl leading-7 text-emerald-50">
              Semoga Allah memberkahi setiap ikhtiar dalam mendampingi para
              santri di bulan Ramadhan ini.
            </p>
            <span className="mt-5 inline-flex rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1.5 text-xs font-bold text-amber-100">
              {user.role.replaceAll("_", " ")}
            </span>
          </div>
        </section>

        {pageError && (
          <p
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
            role="alert"
          >
            {pageError}
          </p>
        )}

        <section aria-label="Ringkasan statistik">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-amber-600">Ringkasan</p>
              <h2 className="mt-1 text-2xl font-extrabold text-emerald-950">
                Aktivitas PESRA
              </h2>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 shadow-sm">
              1447 Hijriah
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <article
                className="rounded-2xl bg-gradient-to-br from-emerald-500/30 via-emerald-100 to-amber-200/50 p-[1px] shadow-lg shadow-emerald-950/5"
                key={stat.label}
              >
                <div className="flex h-full items-center justify-between rounded-[15px] bg-white p-5">
                  <div>
                    <p className="text-sm font-semibold text-gray-600">
                      {stat.label}
                    </p>
                    <p className="mt-2 text-2xl font-extrabold text-gray-900">
                      {stat.value}
                    </p>
                  </div>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                    <StatIcon name={stat.icon} />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-4">
            <p className="text-sm font-semibold text-amber-600">Akses cepat</p>
            <h2 className="mt-1 text-2xl font-extrabold text-emerald-950">
              Kelola kegiatan
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: "Daftarkan Santri", href: "/daftar", icon: "+" },
              { label: "Lihat Data Santri", href: "/data", icon: "▤" },
              { label: "Isi Absensi", href: "/absensi", icon: "✓" },
            ].map((action) => (
              <button
                className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                key={action.href}
                onClick={() => router.push(action.href)}
                type="button"
              >
                <span className="font-bold text-gray-900">{action.label}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-xl font-bold text-white">
                  {action.icon}
                </span>
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
          <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-amber-600">
                  Data terbaru
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-emerald-950">
                  Santri Terdaftar
                </h2>
              </div>
              <button
                className="text-sm font-bold text-emerald-700 hover:text-emerald-900"
                onClick={() => router.push("/data")}
                type="button"
              >
                Lihat semua →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-emerald-50/70 text-xs uppercase tracking-wide text-emerald-950">
                  <tr>
                    <th className="px-5 py-3" scope="col">Nama</th>
                    <th className="px-5 py-3" scope="col">Kelompok</th>
                    <th className="px-5 py-3" scope="col">Kelas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoading ? (
                    <tr>
                      <td className="px-5 py-8 text-center text-gray-600" colSpan={3}>
                        Memuat data santri...
                      </td>
                    </tr>
                  ) : santri.length === 0 ? (
                    <tr>
                      <td className="px-5 py-8 text-center text-gray-600" colSpan={3}>
                        Belum ada data santri.
                      </td>
                    </tr>
                  ) : (
                    santri.slice(0, 5).map((student) => (
                      <tr className="hover:bg-emerald-50/40" key={student.id}>
                        <td className="px-5 py-3 font-semibold text-gray-900">
                          {student.nama_lengkap}
                        </td>
                        <td className="px-5 py-3 text-gray-700">
                          {student.tb_kelompok?.nama_kelompok ?? "—"}
                        </td>
                        <td className="px-5 py-3 text-gray-700">
                          {[student.tingkat?.toUpperCase(), student.kelas]
                            .filter(Boolean)
                            .join(" / ") || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-amber-600">Kehadiran</p>
            <h2 className="mt-1 text-lg font-extrabold text-emerald-950">
              Progres Absensi
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Persentase hadir dari data absensi tercatat.
            </p>
            <div className="mt-6 flex h-48 items-end gap-3 border-b border-gray-200 pb-2">
              {chartDays.length === 0 ? (
                <p className="mb-12 w-full text-center text-sm text-gray-500">
                  Belum ada data absensi.
                </p>
              ) : (
                chartDays.map((day) => (
                  <div
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                    key={day.date}
                  >
                    <span className="text-[10px] font-bold text-emerald-800">
                      {day.percentage}%
                    </span>
                    <div className="flex h-36 w-full items-end overflow-hidden rounded-t-lg bg-emerald-50">
                      <div
                        aria-label={`${day.percentage}% hadir`}
                        className="w-full rounded-t-lg bg-gradient-to-t from-emerald-700 to-emerald-500"
                        role="img"
                        style={{ height: `${day.percentage}%`, minHeight: "4px" }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-gray-600">
                      {day.date.slice(5)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <button
              className="mt-5 text-sm font-bold text-emerald-700 hover:text-emerald-900"
              onClick={() => router.push("/absensi/progres")}
              type="button"
            >
              Lihat rekap absensi →
            </button>
          </section>
        </div>
      </main>
    </Layout>
  );
}
