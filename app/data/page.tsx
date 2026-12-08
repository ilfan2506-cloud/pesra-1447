"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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
    const storedUser = localStorage.getItem("pesra_user");
    if (!storedUser) { router.replace("/login"); return; }
    try {
      const parsed = JSON.parse(storedUser);
      setRole(parsed.role as UserRole);
    } catch { router.replace("/login"); }
  }, [router]);

  useEffect(() => {
    if (!role) return;
    let isActive = true;
    async function loadSantri() {
      setIsLoading(true);
      setPageError("");
      try {
        const res = await fetch("/api/santri", {
          headers: { "x-user-role": role ?? "" },
        });
        if (!isActive) return;
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Gagal memuat");
        }
        const data = (await res.json()) as Santri[];
        setSantri(data);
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
  }, [role]);

  const filteredSantri = useMemo(() => santri.filter((item) => {
    const matchesTingkat = !tingkatFilter || item.tingkat?.toLowerCase() === tingkatFilter;
    const matchesStatus = !statusFilter || item.status_anak === statusFilter;
    const matchesPembayaran = pembayaranFilter === "semua" || (pembayaranFilter === "terkonfirmasi" && item.pembayaran_dikonfirmasi === true) || (pembayaranFilter === "belum" && item.pembayaran_dikonfirmasi !== true);
    const matchesSearch = item.nama_lengkap.toLowerCase().includes(search.trim().toLowerCase());
    return matchesTingkat && matchesStatus && matchesPembayaran && matchesSearch;
  }), [santri, tingkatFilter, statusFilter, pembayaranFilter, search]);

  async function confirmPayment(id: number) {
    const { error } = await supabase.from("santri").update({ pembayaran_dikonfirmasi: true }).eq("id", id);
    if (error) { window.alert(error.message); return; }
    setSantri((cur) => cur.map((it) => it.id === id ? { ...it, pembayaran_dikonfirmasi: true } : it));
    setSelectedIds((cur) => cur.filter((sid) => sid !== id));
  }

  async function deleteSantri(item: Santri) {
    if (!window.confirm(`Hapus data santri ${item.nama_lengkap}?`)) return;
    const { error } = await supabase.from("santri").delete().eq("id", item.id);
    if (error) { window.alert(error.message); return; }
    setSantri((cur) => cur.filter((s) => s.id !== item.id));
  }

  async function confirmSelectedPayments() {
    if (selectedIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const { error } = await supabase.from("santri").update({ pembayaran_dikonfirmasi: true }).in("id", selectedIds);
      if (error) throw error;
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
    <main className="min-h-screen bg-gray-100">
      <header className="border-b-2 border-emerald-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <h1 className="text-xl font-extrabold text-gray-900">Data Santri - <span className="text-emerald-700">Aman Server-Side</span></h1>
          <div className="flex gap-2">
            <button className="rounded-lg border-2 border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-900 hover:bg-gray-50" onClick={() => router.push("/dashboard")}>Dashboard</button>
            <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700" onClick={() => router.push("/daftar")}>Daftar Santri</button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-gray-900">Daftar Santri <span className="font-mono text-emerald-700">({role})</span></h2>
          <button disabled={selectedIds.length === 0 || isBulkUpdating} onClick={confirmSelectedPayments} className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-50">
            {isBulkUpdating ? "Memproses..." : `Konfirmasi Terpilih (${selectedIds.length})`}
          </button>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl bg-white p-4 shadow-sm border border-gray-200 sm:grid-cols-4">
          <select className={inputClassName} value={tingkatFilter} onChange={(e) => setTingkatFilter(e.target.value)}><option value="">Semua Tingkat</option><option value="sd">SD</option><option value="smp">SMP</option></select>
          <select className={inputClassName} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">Semua Status</option><option value="reguler">Reguler</option><option value="yatim">Yatim</option><option value="piatu">Piatu</option><option value="yatim_piatu">Yatim piatu</option><option value="tidak_mampu">Tidak mampu</option></select>
          <select className={inputClassName} value={pembayaranFilter} onChange={(e) => setPembayaranFilter(e.target.value)}><option value="semua">Semua Pembayaran</option><option value="terkonfirmasi">Terkonfirmasi</option><option value="belum">Belum</option></select>
          <input className={inputClassName} placeholder="Cari nama..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {pageError && <p className="mb-4 rounded-lg border-2 border-red-200 bg-red-50 p-3 text-sm font-bold text-red-800">{pageError}</p>}

        <div className="overflow-x-auto rounded-xl border-2 border-gray-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 text-left">
            <thead className="bg-emerald-50">
              <tr>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Pilih</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">No</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Nama Lengkap</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Kelompok</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Tingkat</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Status</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Iuran</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Bayar</th>
                <th className="px-4 py-3 text-xs font-extrabold uppercase text-emerald-900">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {isLoading ? <tr><td colSpan={9} className="px-4 py-10 text-center font-bold text-gray-900">Memuat data...</td></tr> : filteredSantri.length === 0 ? <tr><td colSpan={9} className="px-4 py-10 text-center font-bold text-gray-500">Tidak ada data</td></tr> : filteredSantri.map((item, i) => (
                <tr key={item.id} className="hover:bg-emerald-50/50">
                  <td className="px-4 py-3"><input type="checkbox" className="h-4 w-4" checked={selectedIds.includes(item.id)} onChange={() => toggleSelected(item.id)} /></td>
                  <td className="px-4 py-3 text-sm font-bold text-gray-900">{i+1}</td>
                  <td className="px-4 py-3 text-sm font-bold text-gray-900">{item.nama_lengkap}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-gray-800">{item.tb_kelompok?.nama_kelompok ?? "—"}</td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.tingkat ?? "—"}</td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.status_anak ?? "—"}</td>
                  <td className="px-4 py-3 text-sm font-bold text-gray-900">Rp {(item.iuran ?? 0).toLocaleString("id-ID")}</td>
                  <td className="px-4 py-3">{item.pembayaran_dikonfirmasi ? <span className="inline-flex rounded-full bg-green-100 px-3 py-1 text-xs font-extrabold text-green-800 border border-green-200">Terkonfirmasi</span> : <span className="inline-flex rounded-full bg-yellow-100 px-3 py-1 text-xs font-extrabold text-yellow-800 border border-yellow-200">Belum</span>}</td>
                  <td className="px-4 py-3"><div className="flex gap-2">{!item.pembayaran_dikonfirmasi && <button onClick={() => confirmPayment(item.id)} className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700">Konfirmasi</button>}<button onClick={() => deleteSantri(item)} className="rounded-md border-2 border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50">Hapus</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}