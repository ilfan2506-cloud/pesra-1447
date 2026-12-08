"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Layout from "@/app/components/Layout";
import { apiRequest } from "@/lib/api-client";

type UserRole =
  | "admin"
  | "ketua"
  | "bendahara"
  | `instruktur${string}`;

type Santri = {
  id: number;
  nama_lengkap: string;
  id_kelompok: number;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  asal_sekolah: string | null;
  tingkat: string | null;
  kelas: string | null;
  jk: string | null;
  status_anak: string | null;
  iuran: number | null;
  pembayaran_dikonfirmasi: boolean | null;
  tb_kelompok: { nama_kelompok: string } | null;
};

type Kelompok = {
  id: number;
  nama_kelompok: string;
};

type EditForm = {
  nama_lengkap: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  asal_sekolah: string;
  tingkat: string;
  kelas: string;
  jk: string;
  status_anak: string;
  id_kelompok: string;
  pembayaran_dikonfirmasi: boolean;
};

function isInstructorRole(role: UserRole) {
  return role.startsWith("instruktur");
}

const inputClassName = "rounded-lg border-2 border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function DataPage() {
  const router = useRouter();
  const isRedirecting = useRef(false);
  const [role, setRole] = useState<UserRole | null>(null);
  const [santri, setSantri] = useState<Santri[]>([]);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [tingkatFilter, setTingkatFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pembayaranFilter, setPembayaranFilter] = useState("semua");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [isMovingGroup, setIsMovingGroup] = useState(false);
  const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false);
  const [moveGroupId, setMoveGroupId] = useState("");
  const [moveGroupError, setMoveGroupError] = useState("");
  const [pageError, setPageError] = useState("");
  const [groupError, setGroupError] = useState("");
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  const handleUnauthorized = useCallback(() => {
    if (isRedirecting.current) {
      return;
    }
    isRedirecting.current = true;
    ["pesra_user", "user", "role", "username"].forEach((key) =>
      localStorage.removeItem(key),
    );
    void fetch("/api/logout", { method: "POST" })
      .catch(() => undefined)
      .finally(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    let isActive = true;

    async function checkAuthentication() {
      await Promise.resolve();

      if (!isActive) return;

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
          typeof parsedUser.role === "string"
        ) {
          setRole(parsedUser.role as UserRole);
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
    if (!role) return;
    let isActive = true;
    async function loadSantri() {
      setIsLoading(true);
      setPageError("");
      try {
        const data = await apiRequest<Santri[]>(
          "/api/santri",
          undefined,
          handleUnauthorized,
        );
        if (isActive) setSantri(data);
      } catch (e) {
        if (isActive) {
          setPageError(e instanceof Error ? e.message : "Gagal memuat");
          setSantri([]);
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    }
    void loadSantri();
    return () => { isActive = false; };
  }, [role, handleUnauthorized]);

  useEffect(() => {
    if (role !== "admin") {
      return;
    }

    let isActive = true;
    async function loadGroups() {
      setIsLoadingGroups(true);
      setGroupError("");
      try {
        const data = await apiRequest<Record<string, unknown>[]>(
          "/api/kelompok",
          undefined,
          handleUnauthorized,
        );
        if (!isActive) {
          return;
        }

        const groups = data.flatMap((item) => {
          const rawId = item.id_kelompok ?? item.id;
          const id =
            typeof rawId === "number"
              ? rawId
              : typeof rawId === "string"
                ? Number(rawId)
                : NaN;
          const rawName = item.nama_kelompok ?? item.nama;
          if (!Number.isInteger(id) || typeof rawName !== "string") {
            return [];
          }
          return [{ id, nama_kelompok: rawName }];
        });
        setKelompok(groups);
      } catch (error) {
        if (isActive) {
          setGroupError(
            error instanceof Error ? error.message : "Gagal memuat kelompok",
          );
        }
      } finally {
        if (isActive) {
          setIsLoadingGroups(false);
        }
      }
    }

    void loadGroups();
    return () => {
      isActive = false;
    };
  }, [role, handleUnauthorized]);

  const filteredSantri = useMemo(() => santri.filter((item) => {
    const matchesTingkat = !tingkatFilter || item.tingkat?.toLowerCase() === tingkatFilter;
    const matchesStatus = !statusFilter || item.status_anak === statusFilter;
    const matchesPembayaran = pembayaranFilter === "semua" || (pembayaranFilter === "terkonfirmasi" && item.pembayaran_dikonfirmasi === true) || (pembayaranFilter === "belum" && item.pembayaran_dikonfirmasi !== true);
    const matchesSearch = item.nama_lengkap.toLowerCase().includes(search.trim().toLowerCase());
    return matchesTingkat && matchesStatus && matchesPembayaran && matchesSearch;
  }), [santri, tingkatFilter, statusFilter, pembayaranFilter, search]);

  async function confirmPayment(id: number) {
    try {
      await apiRequest<{ updated: number }>(
        "/api/santri",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: [id] }),
        },
        handleUnauthorized,
      );
      setSantri((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, pembayaran_dikonfirmasi: true }
            : item,
        ),
      );
      setSelectedIds((current) => current.filter((selectedId) => selectedId !== id));
    } catch (error) {
      if (!isRedirecting.current) {
        window.alert(error instanceof Error ? error.message : "Gagal mengonfirmasi pembayaran");
      }
    }
  }

  async function deleteSantri(item: Santri) {
    if (role !== "admin") {
      return;
    }
    if (!window.confirm(`Hapus data santri ${item.nama_lengkap}?`)) return;
    try {
      await apiRequest<{ deleted: number }>(
        "/api/santri",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        },
        handleUnauthorized,
      );
      setSantri((current) => current.filter((student) => student.id !== item.id));
      setSelectedIds((current) =>
        current.filter((selectedId) => selectedId !== item.id),
      );
    } catch (error) {
      if (!isRedirecting.current) {
        window.alert(error instanceof Error ? error.message : "Gagal menghapus santri");
      }
    }
  }

  async function confirmSelectedPayments() {
    if (selectedIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      await apiRequest<{ updated: number }>(
        "/api/santri",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: selectedIds }),
        },
        handleUnauthorized,
      );
      setSantri((cur) => cur.map((it) => selectedIds.includes(it.id) ? { ...it, pembayaran_dikonfirmasi: true } : it));
      setSelectedIds([]);
    } catch (e) {
      if (!isRedirecting.current) {
        window.alert(e instanceof Error ? e.message : "Gagal");
      }
    } finally { setIsBulkUpdating(false); }
  }

  async function moveSelectedSantri(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role !== "admin" || selectedIds.length === 0 || !moveGroupId) {
      return;
    }

    setIsMovingGroup(true);
    setMoveGroupError("");
    try {
      const targetGroupId = Number(moveGroupId);
      await apiRequest<{ moved: number; kelompok_id: number }>(
        "/api/santri",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "move_group",
            ids: selectedIds,
            kelompok_id: targetGroupId,
          }),
        },
        handleUnauthorized,
      );
      const group = kelompok.find((item) => item.id === targetGroupId);
      setSantri((current) =>
        current.map((item) =>
          selectedIds.includes(item.id)
            ? {
                ...item,
                id_kelompok: targetGroupId,
                tb_kelompok: group
                  ? { nama_kelompok: group.nama_kelompok }
                  : null,
              }
            : item,
        ),
      );
      setSelectedIds([]);
      setIsMoveDialogOpen(false);
      setMoveGroupId("");
    } catch (error) {
      if (!isRedirecting.current) {
        setMoveGroupError(
          error instanceof Error ? error.message : "Gagal memindahkan santri",
        );
      }
    } finally {
      setIsMovingGroup(false);
    }
  }

  function openEdit(item: Santri) {
    if (!role || (role !== "admin" && !isInstructorRole(role))) {
      return;
    }
    setEditingSantri(item);
    setEditForm({
      nama_lengkap: item.nama_lengkap,
      tempat_lahir: item.tempat_lahir ?? "",
      tanggal_lahir: item.tanggal_lahir ?? "",
      asal_sekolah: item.asal_sekolah ?? "",
      tingkat: item.tingkat ?? "",
      kelas: item.kelas ?? "",
      jk: item.jk ?? "",
      status_anak: item.status_anak ?? "",
      id_kelompok: String(item.id_kelompok),
      pembayaran_dikonfirmasi: item.pembayaran_dikonfirmasi === true,
    });
    setEditError("");
  }

  function updateEditField<K extends keyof EditForm>(
    field: K,
    value: EditForm[K],
  ) {
    setEditForm((current) =>
      current ? { ...current, [field]: value } : current,
    );
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !editingSantri ||
      !editForm ||
      !role ||
      (role !== "admin" && !isInstructorRole(role))
    ) {
      return;
    }

    setIsSavingEdit(true);
    setEditError("");
    try {
      const payload = {
        id: editingSantri.id,
        nama_lengkap: editForm.nama_lengkap,
        tempat_lahir: editForm.tempat_lahir,
        tanggal_lahir: editForm.tanggal_lahir,
        asal_sekolah: editForm.asal_sekolah,
        tingkat: editForm.tingkat,
        kelas: editForm.kelas,
        jk: editForm.jk,
        status_anak: editForm.status_anak,
        ...(role === "admin"
          ? {
              kelompok_id: Number(editForm.id_kelompok),
              status_pembayaran: editForm.pembayaran_dikonfirmasi
                ? "terkonfirmasi"
                : "belum",
            }
          : {}),
      };
      const updated = await apiRequest<Partial<Santri>>(
        "/api/santri",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        handleUnauthorized,
      );
      const updatedGroupId =
        role === "admin"
          ? Number(editForm.id_kelompok)
          : editingSantri.id_kelompok;
      const selectedGroup = kelompok.find((item) => item.id === updatedGroupId);
      setSantri((current) =>
        current.map((item) =>
          item.id === editingSantri.id
            ? {
                ...item,
                ...updated,
                id_kelompok: updatedGroupId,
                tb_kelompok: selectedGroup
                  ? { nama_kelompok: selectedGroup.nama_kelompok }
                  : item.tb_kelompok,
              }
            : item,
        ),
      );
      setEditingSantri(null);
      setEditForm(null);
    } catch (error) {
      if (!isRedirecting.current) {
        setEditError(
          error instanceof Error ? error.message : "Gagal memperbarui data",
        );
      }
    } finally {
      setIsSavingEdit(false);
    }
  }

  function toggleSelected(id: number) {
    setSelectedIds((cur) => cur.includes(id) ? cur.filter((sid) => sid !== id) : [...cur, id]);
  }

  if (!role) return null;

  return (
    <Layout role={role}>
      <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-amber-600">Manajemen data</p>
            <h1 className="mt-1 text-2xl font-extrabold text-emerald-950">
              Data Santri
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Kelola data, kelompok, dan konfirmasi pembayaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold capitalize text-emerald-900">
              {role.replaceAll("_", " ")}
            </span>
            <button
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800"
              onClick={() => router.push("/daftar")}
              type="button"
            >
              + Daftarkan Santri
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
          <select
            aria-label="Filter tingkat"
            className={inputClassName}
            onChange={(event) => setTingkatFilter(event.target.value)}
            value={tingkatFilter}
          >
            <option value="">Semua Tingkat</option>
            <option value="sd">SD</option>
            <option value="smp">SMP</option>
          </select>
          <select
            aria-label="Filter status"
            className={inputClassName}
            onChange={(event) => setStatusFilter(event.target.value)}
            value={statusFilter}
          >
            <option value="">Semua Status</option>
            <option value="reguler">Reguler</option>
            <option value="yatim">Yatim</option>
            <option value="piatu">Piatu</option>
            <option value="yatim_piatu">Yatim piatu</option>
            <option value="tidak_mampu">Tidak mampu</option>
          </select>
          <select
            aria-label="Filter pembayaran"
            className={inputClassName}
            onChange={(event) => setPembayaranFilter(event.target.value)}
            value={pembayaranFilter}
          >
            <option value="semua">Semua Pembayaran</option>
            <option value="terkonfirmasi">Terkonfirmasi</option>
            <option value="belum">Belum</option>
          </select>
          <input
            aria-label="Cari nama santri"
            className={inputClassName}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama santri..."
            value={search}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-gray-600">
            {isLoading ? "Memuat data..." : `${filteredSantri.length} santri`}
          </p>
          <div className="flex flex-wrap gap-2">
            {role === "admin" && (
              <button
                className="rounded-xl border-2 border-emerald-700 bg-white px-4 py-2.5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  setMoveGroupId("");
                  setMoveGroupError("");
                  setIsMoveDialogOpen(true);
                }}
                type="button"
              >
                Pindah Kelompok ({selectedIds.length})
              </button>
            )}
            <button
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={selectedIds.length === 0 || isBulkUpdating}
              onClick={confirmSelectedPayments}
              type="button"
            >
              {isBulkUpdating
                ? "Memproses..."
                : `Konfirmasi Bayar Terpilih (${selectedIds.length})`}
            </button>
          </div>
        </div>

        {pageError && (
          <p
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"
            role="alert"
          >
            {pageError}
          </p>
        )}

        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-emerald-50/80">
              <tr>
                {[
                  "Pilih",
                  "No",
                  "Nama Lengkap",
                  "Kelompok",
                  "Tingkat",
                  "Kelas",
                  "Status Anak",
                  "Iuran",
                  "Pembayaran",
                  "Aksi",
                ].map((heading) => (
                  <th
                    className="whitespace-nowrap px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-emerald-950"
                    key={heading}
                    scope="col"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td
                    className="px-4 py-10 text-center font-medium text-gray-700"
                    colSpan={10}
                  >
                    Memuat data santri...
                  </td>
                </tr>
              ) : filteredSantri.length === 0 ? (
                <tr>
                  <td
                    className="px-4 py-10 text-center font-medium text-gray-600"
                    colSpan={10}
                  >
                    Tidak ada data santri yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredSantri.map((item, index) => (
                  <tr className="transition hover:bg-emerald-50/40" key={item.id}>
                    <td className="px-4 py-3">
                      <input
                        aria-label={`Pilih ${item.nama_lengkap}`}
                        checked={selectedIds.includes(item.id)}
                        className="h-4 w-4 accent-emerald-700"
                        onChange={() => toggleSelected(item.id)}
                        type="checkbox"
                      />
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-700">
                      {index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-bold text-gray-900">
                      {item.nama_lengkap}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-700">
                      {item.tb_kelompok?.nama_kelompok ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-700">
                      {item.tingkat?.toUpperCase() ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-700">
                      {item.kelas ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium capitalize text-gray-700">
                      {item.status_anak?.replaceAll("_", " ") ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-bold text-gray-900">
                      Rp {(item.iuran ?? 0).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3">
                      {item.pembayaran_dikonfirmasi ? (
                        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
                          Terkonfirmasi
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
                          Belum
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {!item.pembayaran_dikonfirmasi && (
                          <button
                            className="whitespace-nowrap rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                            onClick={() => confirmPayment(item.id)}
                            type="button"
                          >
                            Konfirmasi
                          </button>
                        )}
                        {role === "admin" ||
                        (role !== null && isInstructorRole(role)) ? (
                          <>
                            <button
                              className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                              onClick={() => openEdit(item)}
                              type="button"
                            >
                              Edit
                            </button>
                            {role === "admin" && (
                              <button
                                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                                onClick={() => deleteSantri(item)}
                                type="button"
                              >
                                Hapus
                              </button>
                            )}
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {editingSantri &&
          editForm &&
          role &&
          (role === "admin" || isInstructorRole(role)) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSavingEdit) {
                setEditingSantri(null);
                setEditForm(null);
              }
            }}
          >
            <section
              aria-labelledby="edit-santri-title"
              aria-modal="true"
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-5 shadow-2xl sm:p-7"
              role="dialog"
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-amber-600">
                    PESRA 1447 · {role.replaceAll("_", " ")}
                  </p>
                  <h2
                    className="mt-1 text-2xl font-extrabold text-emerald-950"
                    id="edit-santri-title"
                  >
                    Edit Data Santri
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    Perbarui data {editingSantri.nama_lengkap}.
                  </p>
                </div>
                <button
                  aria-label="Tutup form edit"
                  className="rounded-lg border border-gray-300 px-3 py-2 font-bold text-gray-700 hover:bg-gray-100"
                  disabled={isSavingEdit}
                  onClick={() => {
                    setEditingSantri(null);
                    setEditForm(null);
                  }}
                  type="button"
                >
                  Tutup
                </button>
              </div>

              {editError && (
                <p
                  className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800"
                  role="alert"
                >
                  {editError}
                </p>
              )}
              {groupError && (
                <p
                  className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800"
                  role="alert"
                >
                  Gagal memuat kelompok: {groupError}
                </p>
              )}
              {role !== "admin" && (
                <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
                  Pindah kelompok dan status pembayaran hanya dapat diatur oleh
                  Admin/Bendahara.
                </p>
              )}

              <form className="space-y-5" onSubmit={saveEdit}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Nama lengkap
                    <input
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("nama_lengkap", event.target.value)
                      }
                      required
                      value={editForm.nama_lengkap}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Jenis kelamin
                    <select
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("jk", event.target.value)
                      }
                      value={editForm.jk}
                    >
                      <option value="">Pilih jenis kelamin</option>
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Tempat lahir
                    <input
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("tempat_lahir", event.target.value)
                      }
                      value={editForm.tempat_lahir}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Tanggal lahir
                    <input
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("tanggal_lahir", event.target.value)
                      }
                      type="date"
                      value={editForm.tanggal_lahir}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Asal sekolah
                    <input
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("asal_sekolah", event.target.value)
                      }
                      value={editForm.asal_sekolah}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Tingkat
                    <select
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("tingkat", event.target.value)
                      }
                      value={editForm.tingkat}
                    >
                      <option value="">Pilih tingkat</option>
                      <option value="sd">SD</option>
                      <option value="smp">SMP</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Kelas
                    <input
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("kelas", event.target.value)
                      }
                      value={editForm.kelas}
                    />
                  </label>
                  {role === "admin" ? (
                    <label className="space-y-1.5 text-sm font-bold text-gray-800">
                      Kelompok
                      <select
                        className={inputClassName + " w-full"}
                        disabled={isLoadingGroups || kelompok.length === 0}
                        onChange={(event) =>
                          updateEditField("id_kelompok", event.target.value)
                        }
                        required
                        value={editForm.id_kelompok}
                      >
                        <option value="">
                          {isLoadingGroups ? "Memuat kelompok..." : "Pilih kelompok"}
                        </option>
                        {kelompok.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.nama_kelompok}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="space-y-1.5 text-sm font-bold text-gray-800">
                      Kelompok (dikelola admin)
                      <input
                        className={inputClassName + " w-full disabled:bg-gray-100"}
                        disabled
                        value={
                          editingSantri.tb_kelompok?.nama_kelompok ??
                          `Kelompok ${editingSantri.id_kelompok}`
                        }
                      />
                    </label>
                  )}
                  <label className="space-y-1.5 text-sm font-bold text-gray-800">
                    Status sosial
                    <select
                      className={inputClassName + " w-full"}
                      onChange={(event) =>
                        updateEditField("status_anak", event.target.value)
                      }
                      required
                      value={editForm.status_anak}
                    >
                      <option value="">Pilih status</option>
                      <option value="reguler">Reguler</option>
                      <option value="yatim">Yatim</option>
                      <option value="piatu">Piatu</option>
                      <option value="yatim_piatu">Yatim piatu</option>
                      <option value="tidak_mampu">Tidak mampu</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-3 self-end rounded-xl border-2 border-gray-300 bg-gray-50 px-4 py-3 text-sm font-bold text-gray-800">
                    <input
                      checked={editForm.pembayaran_dikonfirmasi}
                      className="h-4 w-4 accent-emerald-700"
                      disabled={role !== "admin"}
                      onChange={(event) =>
                        updateEditField(
                          "pembayaran_dikonfirmasi",
                          event.target.checked,
                        )
                      }
                      type="checkbox"
                    />
                    Pembayaran terkonfirmasi
                  </label>
                </div>

                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950">
                  Iuran dihitung otomatis: Rp{" "}
                  {(editForm.status_anak === "reguler" ? 75000 : 0).toLocaleString("id-ID")}
                </p>
                <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 pt-5">
                  <button
                    className="rounded-xl border-2 border-gray-300 bg-white px-5 py-2.5 font-bold text-gray-800 hover:bg-gray-100"
                    disabled={isSavingEdit}
                    onClick={() => {
                      setEditingSantri(null);
                      setEditForm(null);
                    }}
                    type="button"
                  >
                    Batal
                  </button>
                  <button
                    className="rounded-xl bg-emerald-700 px-5 py-2.5 font-bold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={
                      isSavingEdit ||
                        (role === "admin" &&
                          (isLoadingGroups || kelompok.length === 0)) ||
                      !editForm.status_anak
                    }
                    type="submit"
                  >
                    {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {isMoveDialogOpen && role === "admin" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4">
            <section
              aria-labelledby="move-santri-title"
              aria-modal="true"
              className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl"
              role="dialog"
            >
              <p className="text-sm font-bold text-amber-600">PESRA 1447 · Admin</p>
              <h2
                className="mt-1 text-xl font-extrabold text-emerald-950"
                id="move-santri-title"
              >
                Pindah Kelompok Santri
              </h2>
              <p className="mt-2 text-sm text-gray-700">
                {selectedIds.length} santri terpilih.
              </p>
              {moveGroupError && (
                <p
                  className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800"
                  role="alert"
                >
                  {moveGroupError}
                </p>
              )}
              {groupError && (
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">
                  Gagal memuat kelompok: {groupError}
                </p>
              )}
              <form className="mt-5 space-y-5" onSubmit={moveSelectedSantri}>
                <label className="block space-y-1.5 text-sm font-bold text-gray-800">
                  Kelompok tujuan
                  <select
                    className={inputClassName + " w-full"}
                    disabled={isLoadingGroups || kelompok.length === 0}
                    onChange={(event) => setMoveGroupId(event.target.value)}
                    required
                    value={moveGroupId}
                  >
                    <option value="">
                      {isLoadingGroups ? "Memuat kelompok..." : "Pilih kelompok"}
                    </option>
                    {kelompok.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama_kelompok}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex justify-end gap-3">
                  <button
                    className="rounded-xl border-2 border-gray-300 px-4 py-2.5 font-bold text-gray-800 hover:bg-gray-100"
                    disabled={isMovingGroup}
                    onClick={() => setIsMoveDialogOpen(false)}
                    type="button"
                  >
                    Batal
                  </button>
                  <button
                    className="rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={
                      isMovingGroup ||
                      isLoadingGroups ||
                      kelompok.length === 0 ||
                      selectedIds.length === 0
                    }
                    type="submit"
                  >
                    {isMovingGroup ? "Memindahkan..." : "Pindahkan Santri"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </Layout>
  );
}