import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 to-white p-6 text-center">
      <div className="bg-white shadow-xl rounded-2xl p-10 max-w-md border border-emerald-100">
        <h1 className="text-4xl font-bold text-emerald-700">PESRA 1447</h1>
        <p className="text-emerald-600 font-medium mt-1">Pesantren Ramadhan 1447 H</p>
        <p className="text-gray-600 mt-4 text-sm">Sistem Manajemen Santri, Kelompok, Absensi & Iuran IMFA</p>
        <Link href="/login" className="mt-8 inline-block w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 rounded-xl transition">
          Masuk ke Sistem
        </Link>
        <p className="text-xs text-gray-400 mt-4">Offline-First • Next.js + Supabase + Vercel</p>
      </div>
    </div>
  );
}