"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Layout from "@/app/components/Layout";
import { supabase } from "@/lib/supabase";

const TANGGAL_LIBUR = ["2026-02-27", "2026-03-06", "2026-03-13"];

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

type AttendanceStatus = "" | "hadir" | "izin" | "sakit" | "alfa";

type AttendanceDraft = {
  status: AttendanceStatus;
  keterangan: string;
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

export default function AbsensiPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole | null>(null);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [santri, setSantri] = useState<Santri[]>([]);
  const [attendance, setAttendance] = useState<Record<number, AttendanceDraft>>(
    {},
  );
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [isLoadingSantri, setIsLoadingSantri] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pageError, setPageError] = useState("");
  const isHoliday = TANGGAL_LIBUR.includes(selectedDate);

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
    if (!role || !selectedDate || !selectedGroup || isHoliday) {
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

    async function loadSantri() {
      setIsLoadingSantri(true);
      setPageError("");

      try {
        const response = await fetch("/api/santri", {
          headers: {
            "x-username": localStorage.getItem("username") ?? "",
          },
        });

        if (!isActive) {
          return;
        }

        if (!response.ok) {
          const errorBody: unknown = await response.json();
          const message =
            typeof errorBody === "object" &&
            errorBody !== null &&
            "error" in errorBody &&
            typeof errorBody.error === "string"
              ? errorBody.error
              : "Gagal memuat data santri.";
          setPageError(message);
          setSantri([]);
          setAttendance({});
          return;
        }

        const scopedStudents = (await response.json()) as Santri[];
        const students = scopedStudents.filter(
          (student) => student.id_kelompok === groupId,
        );
        const initialAttendance: Record<number, AttendanceDraft> = {};

        for (const student of students) {
          initialAttendance[student.id] = { status: "", keterangan: "" };
        }

        setSantri(students);
        setAttendance(initialAttendance);
      } catch (error) {
        if (isActive) {
          console.error(error);
          setPageError(
            error instanceof Error ? error.message : "Gagal memuat santri.",
          );
          setSantri([]);
          setAttendance({});
        }
      } finally {
        if (isActive) {
          setIsLoadingSantri(false);
        }
      }
    }

    void loadSantri();

    return () => {
      isActive = false;
    };
  }, [role, selectedDate, selectedGroup, isHoliday]);

  function updateAttendance(
    santriId: number,
    field: keyof AttendanceDraft,
    value: string,
  ) {
    setAttendance((currentAttendance) => ({
      ...currentAttendance,
      [santriId]: {
        ...currentAttendance[santriId],
        [field]: value,
      },
    }));
  }

  async function saveAttendance() {
    if (isHoliday || !selectedDate || !selectedGroup || santri.length === 0) {
      return;
    }

    if (santri.some((student) => !attendance[student.id]?.status)) {
      window.alert("Pilih status absensi untuk setiap santri.");
      return;
    }

    setIsSaving(true);

    try {
      const results = await Promise.all(
        santri.map((student) => {
          const draft = attendance[student.id];

          return supabase.from("absensi").upsert(
            {
              santri_id: parseInt(String(student.id), 10),
              tanggal: selectedDate,
              status: draft.status,
              keterangan: draft.keterangan,
            },
            { onConflict: "santri_id,tanggal" },
          );
        }),
      );

      const failedResult = results.find((result) => result.error);
      if (failedResult?.error) {
        console.error(failedResult.error);
        window.alert(failedResult.error.message);
        return;
      }

      window.alert("Absensi berhasil disimpan");
    } catch (error) {
      console.error(error);
      window.alert(
        error instanceof Error ? error.message : "Gagal menyimpan absensi.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (!role) {
    return null;
  }

  const currentGroup = kelompok.find(
    (item) => String(item.id) === selectedGroup,
  );

  return (
    <Layout role={role}>
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-amber-600">Kehadiran</p>
            <h1 className="mt-1 text-2xl font-extrabold text-emerald-950">
              Absensi Santri
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Pilih tanggal dan kelompok untuk mengisi kehadiran.
            </p>
          </div>
          <button
            className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-50"
            onClick={() => router.push("/absensi/progres")}
            type="button"
          >
            Lihat Progres
          </button>
        </div>

        <section>
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:grid-cols-2">
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-gray-700"
              htmlFor="tanggal"
            >
              Tanggal
            </label>
            <input
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              id="tanggal"
              max="2026-03-15"
              min="2026-02-23"
              onChange={(event) => {
                setSelectedDate(event.target.value);
                setSantri([]);
                setAttendance({});
                setPageError("");
              }}
              type="date"
              value={selectedDate}
            />
          </div>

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
                setAttendance({});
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
        </div>

        {pageError && (
          <p
            className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {pageError}
          </p>
        )}

        {isHoliday ? (
          <div
            className="rounded-2xl border-2 border-red-300 bg-red-50 px-6 py-10 text-center text-2xl font-extrabold text-red-900 shadow-sm"
            role="alert"
          >
            Hari Libur - Absensi tidak bisa diisi (Jumat)
          </div>
        ) : selectedDate && selectedGroup ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950">
              Menampilkan {santri.length} santri - Kelompok{" "}
              {currentGroup?.nama ?? selectedGroup} - Tanggal {selectedDate}
            </p>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead className="bg-emerald-50/80 text-xs uppercase text-emerald-950">
                  <tr>
                    <th className="px-4 py-3" scope="col">
                      No
                    </th>
                    <th className="px-4 py-3" scope="col">
                      Nama
                    </th>
                    <th className="px-4 py-3" scope="col">
                      Status
                    </th>
                    <th className="px-4 py-3" scope="col">
                      Keterangan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {isLoadingSantri ? (
                    <tr>
                      <td className="px-4 py-8 text-center" colSpan={4}>
                        Memuat data santri...
                      </td>
                    </tr>
                  ) : santri.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-gray-500"
                        colSpan={4}
                      >
                        Tidak ada santri di kelompok ini.
                      </td>
                    </tr>
                  ) : (
                    santri.map((student, index) => (
                      <tr key={student.id}>
                        <td className="whitespace-nowrap px-4 py-3">
                          {index + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                          {student.nama_lengkap}
                        </td>
                        <td className="min-w-40 px-4 py-3">
                          <select
                            aria-label={`Status ${student.nama_lengkap}`}
                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                            onChange={(event) =>
                              updateAttendance(
                                student.id,
                                "status",
                                event.target.value,
                              )
                            }
                            value={attendance[student.id]?.status ?? ""}
                          >
                            <option value="">Pilih status</option>
                            <option value="hadir">Hadir</option>
                            <option value="izin">Izin</option>
                            <option value="sakit">Sakit</option>
                            <option value="alfa">Alfa</option>
                          </select>
                        </td>
                        <td className="min-w-64 px-4 py-3">
                          <input
                            aria-label={`Keterangan ${student.nama_lengkap}`}
                            className="w-full rounded-xl border border-gray-300 px-3 py-2 font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                            onChange={(event) =>
                              updateAttendance(
                                student.id,
                                "keterangan",
                                event.target.value,
                              )
                            }
                            type="text"
                            value={attendance[student.id]?.keterangan ?? ""}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <button
              className="mt-5 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={
                isHoliday ||
                isSaving ||
                isLoadingSantri ||
                santri.length === 0
              }
              onClick={saveAttendance}
              type="button"
            >
              {isSaving ? "Menyimpan..." : "Simpan Absensi"}
            </button>
          </div>
        ) : null}
        </section>
      </main>
    </Layout>
  );
}
