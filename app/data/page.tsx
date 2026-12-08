"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type UserRole =
  | "admin"
  | "ketua"
  | "bendahara"
  | "instruktur_putra"
  | "instruktur_putri";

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

const inputClassName =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100";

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
        const validRoles: UserRole[] = [
          "admin",
          "ketua",
          "bendahara",
          "instruktur_putra",
          "instruktur_putri",
        ];

        if (
          typeof parsedUser === "object" &&
          parsedUser !== null &&
          "role" in parsedUser &&
          typeof parsedUser.role === "string" &&
          validRoles.includes(parsedUser.role as UserRole)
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
    if (!role) {
      return;
    }

    let isActive = true;

    async function loadSantri() {
      setIsLoading(true);
      setPageError("");

      try {
        let query = supabase
          .from("santri")
          .select("*, tb_kelompok(nama_kelompok)");

        if (role === "instruktur_putra") {
          query = query.in("id_kelompok", [1, 2]);
        } else if (role === "instruktur_putri") {
          query = query.in("id_kelompok", [3, 4]);
        }

        const { data, error } = await query.order("created_at", {
          ascending: false,
        });

        if (!isActive) {
          return;
        }

        if (error) {
          console.error(error);
          setPageError(error.message);
          setSantri([]);
          return;
        }

        setSantri((data ?? []) as Santri[]);
      } catch (error) {
        if (isActive) {
          console.error(error);
          setPageError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data santri.",
          );
          setSantri([]);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadSantri();

    return () => {
      isActive = false;
    };
  }, [role]);

  const filteredSantri = useMemo(
    () =>
      santri.filter((item) => {
        const matchesTingkat =
          !tingkatFilter || item.tingkat?.toLowerCase() === tingkatFilter;
        const matchesStatus =
          !statusFilter || item.status_anak === statusFilter;
        const matchesPembayaran =
          pembayaranFilter === "semua" ||
          (pembayaranFilter === "terkonfirmasi" &&
            item.pembayaran_dikonfirmasi === true) ||
          (pembayaranFilter === "belum" &&
            item.pembayaran_dikonfirmasi !== true);
        const matchesSearch = item.nama_lengkap
          .toLowerCase()
          .includes(search.trim().toLowerCase());

        return (
          matchesTingkat &&
          matchesStatus &&
          matchesPembayaran &&
          matchesSearch
        );
      }),
    [santri, tingkatFilter, statusFilter, pembayaranFilter, search],
  );

  async function confirmPayment(id: number) {
    const santriItem = santri.find((item) => item.id === id);
    if (!santriItem) {
      return;
    }

    const { error } = await supabase
      .from("santri")
      .update({ pembayaran_dikonfirmasi: true })
      .eq("id", id);

    if (error) {
      console.error(error);
      window.alert(error.message);
      return;
    }

    setSantri((currentSantri) =>
      currentSantri.map((item) =>
        item.id === id ? { ...item, pembayaran_dikonfirmasi: true } : item,
      ),
    );
    setSelectedIds((currentIds) => currentIds.filter((selectedId) => selectedId !== id));
  }

  async function deleteSantri(item: Santri) {
    if (!window.confirm(`Hapus data santri ${item.nama_lengkap}?`)) {
      return;
    }

    const { error } = await supabase
      .from("santri")
      .delete()
      .eq("id", item.id);

    if (error) {
      console.error(error);
      window.alert(error.message);
      return;
    }

    setSantri((currentSantri) =>
      currentSantri.filter((santriItem) => santriItem.id !== item.id),
    );
    setSelectedIds((currentIds) =>
      currentIds.filter((selectedId) => selectedId !== item.id),
    );
  }

  async function confirmSelectedPayments() {
    if (selectedIds.length === 0) {
      return;
    }

    setIsBulkUpdating(true);

    try {
      const { error } = await supabase
        .from("santri")
        .update({ pembayaran_dikonfirmasi: true })
        .in("id", selectedIds);

      if (error) {
        console.error(error);
        window.alert(error.message);
        return;
      }

      setSantri((currentSantri) =>
        currentSantri.map((item) =>
          selectedIds.includes(item.id)
            ? { ...item, pembayaran_dikonfirmasi: true }
            : item,
        ),
      );
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
      window.alert(
        error instanceof Error ? error.message : "Gagal mengonfirmasi pembayaran.",
      );
    } finally {
      setIsBulkUpdating(false);
    }
  }

  function toggleSelected(id: number) {
    setSelectedIds((currentIds) =>
      currentIds.includes(id)
        ? currentIds.filter((selectedId) => selectedId !== id)
        : [...currentIds, id],
    );
  }

  if (!role) {
    return null;
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <h1 className="text-xl font-bold text-gray-900">Data Santri</h1>
          <nav className="flex gap-2">
            <button
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-green-600 hover:text-green-700"
              onClick={() => router.push("/dashboard")}
              type="button"
            >
              Dashboard
            </button>
            <button
              className="rounded-lg bg-[#16a34a] px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700"
              onClick={() => router.push("/daftar")}
              type="button"
            >
              Daftar Santri
            </button>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">
            Daftar Santri
          </h2>
          <button
            className="rounded-lg bg-[#16a34a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={selectedIds.length === 0 || isBulkUpdating}
            onClick={confirmSelectedPayments}
            type="button"
          >
            {isBulkUpdating
              ? "Memproses..."
              : `Konfirmasi Bayar Terpilih (${selectedIds.length})`}
          </button>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            aria-label="Filter status anak"
            className={inputClassName}
            onChange={(event) => setStatusFilter(event.target.value)}
            value={statusFilter}
          >
            <option value="">Semua Status Anak</option>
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
            placeholder="Cari nama..."
            type="search"
            value={search}
          />
        </div>

        {pageError && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            Gagal memuat data santri: {pageError}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-600">
              <tr>
                <th className="px-4 py-3" scope="col">
                  <span className="sr-only">Pilih</span>
                </th>
                <th className="px-4 py-3" scope="col">No</th>
                <th className="px-4 py-3" scope="col">Nama Lengkap</th>
                <th className="px-4 py-3" scope="col">Kelompok</th>
                <th className="px-4 py-3" scope="col">Tingkat</th>
                <th className="px-4 py-3" scope="col">Kelas</th>
                <th className="px-4 py-3" scope="col">Status Anak</th>
                <th className="px-4 py-3" scope="col">Iuran</th>
                <th className="px-4 py-3" scope="col">Pembayaran</th>
                <th className="px-4 py-3" scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {isLoading ? (
                <tr>
                  <td className="px-4 py-8 text-center" colSpan={10}>
                    Memuat data...
                  </td>
                </tr>
              ) : filteredSantri.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-center text-gray-500" colSpan={10}>
                    Tidak ada data santri.
                  </td>
                </tr>
              ) : (
                filteredSantri.map((item, index) => (
                  <tr className="hover:bg-gray-50" key={item.id}>
                    <td className="px-4 py-3">
                      <input
                        aria-label={`Pilih ${item.nama_lengkap}`}
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelected(item.id)}
                        type="checkbox"
                      />
                    </td>
                    <td className="px-4 py-3">{index + 1}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {item.nama_lengkap}
                    </td>
                    <td className="px-4 py-3">
                      {item.tb_kelompok?.nama_kelompok ?? "—"}
                    </td>
                    <td className="px-4 py-3">{item.tingkat ?? "—"}</td>
                    <td className="px-4 py-3">{item.kelas ?? "—"}</td>
                    <td className="px-4 py-3">{item.status_anak ?? "—"}</td>
                    <td className="px-4 py-3">
                      Rp {(item.iuran ?? 0).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3">
                      {item.pembayaran_dikonfirmasi ? (
                        <span className="inline-flex rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800">
                          Terkonfirmasi
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-yellow-100 px-2.5 py-1 text-xs font-medium text-yellow-800">
                          Belum
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {!item.pembayaran_dikonfirmasi && (
                          <button
                            className="rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-green-700"
                            onClick={() => void confirmPayment(item.id)}
                            type="button"
                          >
                            Konfirmasi Bayar
                          </button>
                        )}
                        <button
                          className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                          onClick={() => void deleteSantri(item)}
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
      </section>
    </main>
  );
}
