"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type DashboardUser = {
  nama_lengkap: string;
  role: string;
};

type DashboardStats = {
  santri: number | null;
  kelompok: number | null;
  users: number | null;
};

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({
    santri: null,
    kelompok: null,
    users: null,
  });
  const [statsError, setStatsError] = useState("");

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
          setIsAuthChecked(true);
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

    async function loadStats() {
      try {
        const results = await Promise.all([
          supabase.from("santri").select("*", { count: "exact", head: true }),
          supabase
            .from("tb_kelompok")
            .select("*", { count: "exact", head: true }),
          supabase.from("users").select("*", { count: "exact", head: true }),
        ]);

        if (!isActive) {
          return;
        }

        const [santriResult, kelompokResult, usersResult] = results;

        for (const result of results) {
          if (result.error) {
            console.error(result.error);
          }
        }

        setStats({
          santri: santriResult.error ? null : santriResult.count ?? 0,
          kelompok: kelompokResult.error ? null : kelompokResult.count ?? 0,
          users: usersResult.error ? null : usersResult.count ?? 0,
        });

        const errors = results.flatMap((result) =>
          result.error ? [result.error.message] : [],
        );
        setStatsError(errors.join(" "));
      } catch (error) {
        if (isActive) {
          console.error(error);
          setStatsError("Gagal memuat statistik. Silakan coba kembali.");
        }
      }
    }

    void loadStats();

    return () => {
      isActive = false;
    };
  }, [user]);

  function handleLogout() {
    localStorage.removeItem("pesra_user");
    router.replace("/login");
  }

  if (!isAuthChecked || !user) {
    return null;
  }

  const cards = [
    { label: "Total Santri", value: stats.santri },
    { label: "Total Kelompok", value: stats.kelompok },
    { label: "Total User", value: stats.users },
    { label: "Role Anda", value: user.role },
  ];

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Selamat datang, {user.nama_lengkap}
            </h1>
            <p className="mt-1 text-sm text-gray-600">({user.role})</p>
          </div>
          <button
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-green-600 hover:text-green-700"
            onClick={handleLogout}
            type="button"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <h2 className="mb-6 text-lg font-semibold text-gray-900">
          Ringkasan
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {cards.map((card) => (
            <article
              className="rounded-xl border-l-4 border-[#16a34a] bg-white p-6 shadow-sm"
              key={card.label}
            >
              <p className="text-sm font-medium text-gray-600">{card.label}</p>
              <p className="mt-3 text-3xl font-bold text-gray-900">
                {card.value ?? "—"}
              </p>
            </article>
          ))}
        </div>
        {statsError && (
          <p className="mt-5 text-sm text-red-600" role="alert">
            Gagal memuat sebagian statistik: {statsError}
          </p>
        )}
      </section>
    </main>
  );
}
