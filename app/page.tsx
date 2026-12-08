import Link from "next/link";

export default function Home() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-emerald-700 px-5 py-12">
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full text-white/[0.07]"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern
            height="72"
            id="landing-stars"
            patternUnits="userSpaceOnUse"
            width="72"
          >
            <path
              d="M36 5 43 27 65 20 50 36 65 52 43 45 36 67 29 45 7 52 22 36 7 20 29 27Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect fill="url(#landing-stars)" height="100%" width="100%" />
      </svg>

      <div className="relative w-full max-w-xl rounded-[2rem] border border-white/30 bg-white/95 p-8 text-center shadow-2xl shadow-emerald-950/30 backdrop-blur-xl sm:p-12">
        <p className="font-serif text-xl text-amber-500" lang="ar">
          ﷽
        </p>
        <div className="mx-auto mt-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-500 text-2xl font-black text-white shadow-lg shadow-emerald-900/20">
          P
        </div>
        <p className="mt-6 text-sm font-bold uppercase tracking-[0.25em] text-emerald-700">
          Pesantren Ramadhan IMFA
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-emerald-950 sm:text-5xl">
          PESRA <span className="text-amber-500">1447</span>
        </h1>
        <p className="mt-4 text-base leading-7 text-gray-700">
          Satu ruang untuk mengelola santri, kelompok, kehadiran, dan iuran
          dengan lebih mudah.
        </p>
        <Link
          className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3.5 font-bold text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-200"
          href="/login"
        >
          Masuk ke Sistem <span aria-hidden="true">→</span>
        </Link>
        <p className="mt-5 text-xs font-medium text-gray-500">
          Amanah • Teratur • Penuh keberkahan
        </p>
      </div>
    </main>
  );
}