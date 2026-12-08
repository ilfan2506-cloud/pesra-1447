"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Layout from "@/app/components/Layout";
import { supabase } from "@/lib/supabase";

const TANGGAL_LIBUR = ["2026-02-27", "2026-03-06", "2026-03-13"];
const DEFAULT_TANGGAL_MULAI = "2026-02-23";
const DEFAULT_TANGGAL_SELESAI = "2026-03-15";

type UserRole =
  | "admin"
  | "ketua"
  | "bendahara"
  | "instruktur_putra"
  | "instruktur_putri";

type Kelompok = {
  id: number;
  nama: string;
};

type Santri = {
  id: number;
  nama_lengkap: string;
  id_kelompok: number;
};

type Absensi = {
  santri_id: number;
  status: string;
};

type SantriProgress = {
  id: number;
  nama_lengkap: string;
  hadir: number;
  izin: number;
  sakit: number;
  alfa: number;
  total: number;
  persentase: number;
};

function isUserRole(role: unknown): role is UserRole {
  return (
    role === "admin" ||
    role === "ketua" ||
    role === "bendahara" ||
    role === "instruktur_putra" ||
    role === "instruktur_putri"
  );
}

function getGroupId(item: Record<string, unknown>) {
  const rawId = item.id_kelompok ?? item.id;
  const id =
    typeof rawId === "number"
      ? rawId
      : typeof rawId === "string"
        ? Number(rawId)
        : NaN;

  return Number.isInteger(id) ? id : null;
}

function getEffectiveDays(start: string, end: string) {
  if (!start || !end || start > end) {
    return 0;
  }

  const startTime = Date.parse(`${start}T00:00:00Z`);
  const endTime = Date.parse(`${end}T00:00:00Z`);
  const calendarDays = Math.floor((endTime - startTime) / 86_400_000) + 1;
  const holidays = TANGGAL_LIBUR.filter(
    (holiday) => holiday >= start && holiday <= end,
  ).length;

  return Math.max(0, calendarDays - holidays);
}

function summarizeSantri(santri: Santri[], absensi: Absensi[]) {
  const summaries = new Map<number, SantriProgress>(
    santri.map((student) => [
      student.id,
      {
        id: student.id,
        nama_lengkap: student.nama_lengkap,
        hadir: 0,
        izin: 0,
        sakit: 0,
        alfa: 0,
        total: 0,
        persentase: 0,
      },
    ]),
  );

  for (const record of absensi) {
    const summary = summaries.get(record.santri_id);
    if (!summary) {
      continue;
    }

    switch (record.status.toLowerCase()) {
      case "hadir":
        summary.hadir += 1;
        break;
      case "izin":
        summary.izin += 1;
        break;
      case "sakit":
        summary.sakit += 1;
        break;
      case "alfa":
        summary.alfa += 1;
        break;
    }
  }

  return Array.from(summaries.values()).map((summary) => {
    const total = summary.hadir + summary.izin + summary.sakit + summary.alfa;

    return {
      ...summary,
      total,
      persentase: total === 0 ? 0 : (summary.hadir / total) * 100,
    };
  });
}

function getPercentageBadgeClass(persentase: number) {
  if (persentase >= 80) {
    return "bg-green-100 text-green-800";
  }
  if (persentase >= 60) {
    return "bg-yellow-100 text-yellow-800";
  }
  return "bg-red-100 text-red-800";
}

export default function AbsensiProgressPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole | null>(null);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [tanggalMulai, setTanggalMulai] = useState(DEFAULT_TANGGAL_MULAI);
  const [tanggalSelesai, setTanggalSelesai] = useState(
    DEFAULT_TANGGAL_SELESAI,
  );
  const [santri, setSantri] = useState<Santri[]>([]);
  const [absensi, setAbsensi] = useState<Absensi[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [isLoadingProgress, setIsLoadingProgress] = useState(false);
  const [hasLoadedProgress, setHasLoadedProgress] = useState(false);
  const [pageError, setPageError] = useState("");

  const isDateRangeValid =
    Boolean(tanggalMulai) &&
    Boolean(tanggalSelesai) &&
    tanggalMulai <= tanggalSelesai;
  const effectiveDays = getEffectiveDays(tanggalMulai, tanggalSelesai);
  const progress = useMemo(
    () => summarizeSantri(santri, absensi),
    [santri, absensi],
  );
  const averageAttendance =
    progress.length === 0
      ? 0
      : progress.reduce((sum, student) => sum + student.persentase, 0) /
        progress.length;

  useEffect(() => {
    let isActive = true;

    async function checkAuthentication() {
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
          "role" in parsedUser &&
          isUserRole(parsedUser.role)
        ) {
          setRole(parsedUser.role);
        } else {
          router.replace("/login");
        }
      } catch {
        router.replace("/login");
      }
    }

    void checkAuthentication();

    return () => {
      isActive = false;
    };
  }, [router]);

  useEffect(() => {
    if (!role) {
      return;
    }

    let isActive = true;

    async function loadKelompok() {
      setIsLoadingGroups(true);
      setPageError("");

      try {
        const { data, error } = await supabase
          .from("tb_kelompok")
          .select("*");

        if (!isActive) {
          return;
        }

        if (error) {
          console.error(error);
          setPageError(error.message);
          setKelompok([]);
          return;
        }

        const allowedIds =
          role === "instruktur_putra"
            ? [1, 2]
            : role === "instruktur_putri"
              ? [3, 4]
              : null;
        const groups = ((data ?? []) as Record<string, unknown>[])
          .map((item) => {
            const id = getGroupId(item);
            if (id === null) {
              return null;
            }

            const rawName = item.nama_kelompok ?? item.nama;

            return {
              id,
              nama:
                typeof rawName === "string" ? rawName : `Kelompok ${id}`,
            };
          })
          .filter(
            (item): item is Kelompok =>
              item !== null && (!allowedIds || allowedIds.includes(item.id)),
          );

        setKelompok(groups);
      } catch (error) {
        if (isActive) {
          console.error(error);
          setPageError(
            error instanceof Error
              ? error.message
              : "Gagal memuat kelompok.",
          );
          setKelompok([]);
        }
      } finally {
        if (isActive) {
          setIsLoadingGroups(false);
        }
      }
    }

    void loadKelompok();

    return () => {
      isActive = false;
    };
  }, [role]);

  useEffect(() => {
    if (!role || !selectedGroup || !isDateRangeValid) {
      return;
    }

    const groupId = Number(selectedGroup);
    const allowedIds =
      role === "instruktur_putra"
        ? [1, 2]
        : role === "instruktur_putri"
          ? [3, 4]
          : null;

    if (
      !Number.isInteger(groupId) ||
      (allowedIds !== null && !allowedIds.includes(groupId))
    ) {
      return;
    }

    let isActive = true;

    async function loadProgress() {
      setIsLoadingProgress(true);
      setHasLoadedProgress(false);
      setPageError("");

      try {
        const santriResponse = await fetch("/api/santri", {
          headers: {
            "x-username": localStorage.getItem("username") ?? "",
          },
        });

        if (!isActive) {
          return;
        }

        if (!santriResponse.ok) {
          const errorBody: unknown = await santriResponse.json();
          const message =
            typeof errorBody === "object" &&
            errorBody !== null &&
            "error" in errorBody &&
            typeof errorBody.error === "string"
              ? errorBody.error
              : "Gagal memuat data santri.";
          setPageError(message);
          setSantri([]);
          setAbsensi([]);
          return;
        }

        const scopedSantri = (await santriResponse.json()) as Santri[];
        const students = scopedSantri.filter(
          (student) => student.id_kelompok === groupId,
        );
        setSantri(students);

        if (students.length === 0) {
          setAbsensi([]);
          setHasLoadedProgress(true);
          return;
        }

        const studentIds = students.map((student) => student.id);
        const { data: attendanceData, error: attendanceError } = await supabase
          .from("absensi")
          .select("*, santri(nama_lengkap)")
          .gte("tanggal", tanggalMulai)
          .lte("tanggal", tanggalSelesai)
          .in("santri_id", studentIds);

        if (!isActive) {
          return;
        }

        if (attendanceError) {
          console.error(attendanceError);
          setPageError(attendanceError.message);
          setAbsensi([]);
          return;
        }

        setAbsensi((attendanceData ?? []) as Absensi[]);
        setHasLoadedProgress(true);
      } catch (error) {
        if (isActive) {
          console.error(error);
          setPageError(
            error instanceof Error
              ? error.message
              : "Gagal memuat progres absensi.",
          );
          setSantri([]);
          setAbsensi([]);
        }
      } finally {
        if (isActive) {
          setIsLoadingProgress(false);
        }
      }
    }

    void loadProgress();

    return () => {
      isActive = false;
    };
  }, [role, selectedGroup, tanggalMulai, tanggalSelesai, isDateRangeValid]);

  if (!role) {
    return null;
  }

  return (
    <Layout role={role}>
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <p className="text-sm font-semibold text-amber-600">Kehadiran</p>
          <h1 className="mt-1 text-2xl font-extrabold text-emerald-950">
            Progres Absensi
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Pantau rekap kehadiran santri berdasarkan kelompok dan periode.
          </p>
        </div>

        <section>
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm md:grid-cols-3">
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-gray-700"
              htmlFor="kelompok"
            >
              Kelompok
            </label>
            <select
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              id="kelompok"
              onChange={(event) => {
                setSelectedGroup(event.target.value);
                setSantri([]);
                setAbsensi([]);
                setHasLoadedProgress(false);
                setIsLoadingProgress(false);
                setPageError("");
              }}
              value={selectedGroup}
            >
              <option value="">
                {isLoadingGroups ? "Memuat kelompok..." : "Pilih kelompok"}
              </option>
              {kelompok.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-gray-700"
              htmlFor="tanggal-mulai"
            >
              Tanggal mulai
            </label>
            <input
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              id="tanggal-mulai"
              onChange={(event) => {
                setTanggalMulai(event.target.value);
                setSantri([]);
                setAbsensi([]);
                setHasLoadedProgress(false);
                setIsLoadingProgress(false);
                setPageError("");
              }}
              type="date"
              value={tanggalMulai}
            />
          </div>

          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-gray-700"
              htmlFor="tanggal-selesai"
            >
              Tanggal selesai
            </label>
            <input
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              id="tanggal-selesai"
              onChange={(event) => {
                setTanggalSelesai(event.target.value);
                setSantri([]);
                setAbsensi([]);
                setHasLoadedProgress(false);
                setIsLoadingProgress(false);
                setPageError("");
              }}
              type="date"
              value={tanggalSelesai}
            />
          </div>
        </div>

        {!isDateRangeValid && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            Tanggal mulai harus sebelum atau sama dengan tanggal selesai.
          </p>
        )}

        {pageError && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            Gagal memuat progres absensi: {pageError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total Hari Efektif", value: effectiveDays },
            { label: "Rata-rata Kehadiran", value: `${averageAttendance.toFixed(1)}%` },
            { label: "Total Santri", value: santri.length },
            { label: "Total Absensi Tercatat", value: absensi.length },
          ].map((card) => (
            <article
              className="rounded-2xl border-l-4 border-emerald-600 bg-white p-5 shadow-sm"
              key={card.label}
            >
              <p className="text-sm font-medium text-gray-600">{card.label}</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {card.value}
              </p>
            </article>
          ))}
        </div>

        {isLoadingProgress ? (
          <p className="rounded-2xl bg-white p-8 text-center font-medium text-gray-700 shadow-sm">
            Memuat progres absensi...
          </p>
        ) : !selectedGroup ? (
          <p className="rounded-2xl bg-white p-8 text-center font-medium text-gray-700 shadow-sm">
            Pilih kelompok untuk melihat progres absensi.
          </p>
        ) : hasLoadedProgress && absensi.length === 0 ? (
          <p className="rounded-2xl bg-white p-8 text-center font-medium text-gray-700 shadow-sm">
            Belum ada data absensi untuk filter ini
          </p>
        ) : hasLoadedProgress ? (
          <>
            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <h2 className="mb-5 text-lg font-extrabold text-emerald-950">
                Persentase Kehadiran per Santri
              </h2>
              <div className="space-y-4">
                {progress.map((student) => (
                  <div
                    className="grid grid-cols-[minmax(7rem,12rem)_1fr_4rem] items-center gap-3"
                    key={student.id}
                  >
                    <span className="truncate text-sm font-medium text-gray-800">
                      {student.nama_lengkap}
                    </span>
                    <div
                      aria-label={`${student.persentase.toFixed(1)}% hadir`}
                      className="h-4 overflow-hidden rounded-full bg-emerald-50"
                      role="img"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all"
                        style={{ width: `${student.persentase}%` }}
                      />
                    </div>
                    <span className="text-right text-sm font-bold text-gray-800">
                      {student.persentase.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead className="bg-emerald-50/80 text-xs uppercase text-emerald-950">
                  <tr>
                    <th className="px-4 py-3" scope="col">No</th>
                    <th className="px-4 py-3" scope="col">Nama Santri</th>
                    <th className="px-4 py-3" scope="col">Hadir</th>
                    <th className="px-4 py-3" scope="col">Izin</th>
                    <th className="px-4 py-3" scope="col">Sakit</th>
                    <th className="px-4 py-3" scope="col">Alfa</th>
                    <th className="px-4 py-3" scope="col">Total</th>
                    <th className="px-4 py-3" scope="col">Persentase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {progress.map((student, index) => (
                    <tr key={student.id}>
                      <td className="px-4 py-3">{index + 1}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {student.nama_lengkap}
                      </td>
                      <td className="px-4 py-3">{student.hadir}</td>
                      <td className="px-4 py-3">{student.izin}</td>
                      <td className="px-4 py-3">{student.sakit}</td>
                      <td className="px-4 py-3">{student.alfa}</td>
                      <td className="px-4 py-3">{student.total}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getPercentageBadgeClass(
                            student.persentase,
                          )}`}
                        >
                          {student.persentase.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        ) : (
          <p className="rounded-xl bg-white p-8 text-center text-gray-600 shadow-sm">
            Pilih kelompok dan rentang tanggal untuk melihat progres absensi.
          </p>
        )}
        </section>
      </main>
    </Layout>
  );
}
