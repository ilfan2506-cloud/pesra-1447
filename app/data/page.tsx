"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Layout from "@/app/components/Layout";
import { apiRequest } from "@/lib/api-client";

type UserRole = "admin" | "ketua" | "bendahara" | "instruktur_putra" | "instruktur_putri";

type Santri = {
  id: number;
  nama_lengkap: string;
  id_kelompok: number;
  tingkat: string | null;
  kelas: string | null;
  status_anak: string | null;
  iuran: number | null;
  pembayaran_dikonfirmasi: boolean | null;
  tb_kelompok: { nama_kelompok: string } | null;
};

const inputClassName = "rounded-lg border-2 border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function DataPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole | null>(null);
  const [santri, setSantri] = useState<Santri[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [tingkatFilter, setTingkatFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pembayaranFilter, setPembayaranFilter] = useState("semua");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [pageError, setPageError] = useState("");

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
          () => router.replace("/login"),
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
  }, [role, router]);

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
        () => router.replace("/login"),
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
      window.alert(error instanceof Error ? error.message : "Gagal mengonfirmasi pembayaran");
    }
  }

  async function deleteSantri(item: Santri) {
    if (!window.confirm(`Hapus data santri ${item.nama_lengkap}?`)) return;
    try {
      await apiRequest<{ deleted: number }>(
        "/api/santri",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        },
        () => router.replace("/login"),
      );
      setSantri((current) => current.filter((student) => student.id !== item.id));
      setSelectedIds((current) =>
        current.filter((selectedId) => selectedId !== item.id),
      );
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Gagal menghapus santri");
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
        () => router.replace("/login"),
      );
      setSantri((cur) => cur.map((it) => selectedIds.includes(it.id) ? { ...it, pembayaran_dikonfirmasi: true } : it));
      setSelectedIds([]);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Gagal");
    } finally { setIsBulkUpdating(false); }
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
                        <button
                          className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                          onClick={() => deleteSantri(item)}
                          type="button"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </Layout>
  );
}