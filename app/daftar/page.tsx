"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type FormValues = {
  nama_lengkap: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  asal_sekolah: string;
  tingkat: string;
  kelas: string;
  jk: string;
  status_anak: string;
  id_kelompok: string;
};

type Kelompok = Record<string, unknown>;

const initialForm: FormValues = {
  nama_lengkap: "",
  tempat_lahir: "",
  tanggal_lahir: "",
  asal_sekolah: "",
  tingkat: "",
  kelas: "",
  jk: "",
  status_anak: "",
  id_kelompok: "",
};

const inputClassName =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-gray-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100";
const labelClassName = "mb-1.5 block text-sm font-medium text-gray-700";

export default function DaftarPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [form, setForm] = useState<FormValues>(initialForm);
  const [iuran, setIuran] = useState(0);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [kelompokError, setKelompokError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [today, setToday] = useState("");

  useEffect(() => {
    let isActive = true;

    async function setCurrentDate() {
      await Promise.resolve();

      if (!isActive) {
        return;
      }

      const date = new Date();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");

      setToday(`${date.getFullYear()}-${month}-${day}`);
    }

    void setCurrentDate();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    async function checkAuthentication() {
      await Promise.resolve();

      if (!isActive) {
        return;
      }

      if (!localStorage.getItem("pesra_user")) {
        router.replace("/login");
        return;
      }

      setIsAuthenticated(true);
    }

    void checkAuthentication();

    return () => {
      isActive = false;
    };
  }, [router]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let isActive = true;

    async function loadKelompok() {
      const { data, error } = await supabase.from("tb_kelompok").select("*");

      if (!isActive) {
        return;
      }

      if (error) {
        console.error(error);
        setKelompokError(error.message);
        return;
      }

      setKelompok(data ?? []);
    }

    void loadKelompok();

    return () => {
      isActive = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    let isActive = true;

    async function updateIuran() {
      await Promise.resolve();

      if (!isActive) {
        return;
      }

      if (
        ["yatim", "piatu", "yatim_piatu", "tidak_mampu"].includes(
          form.status_anak,
        )
      ) {
        setIuran(0);
      } else if (form.status_anak === "reguler") {
        setIuran(75000);
      }
    }

    void updateIuran();

    return () => {
      isActive = false;
    };
  }, [form.status_anak]);

  function updateField(field: keyof FormValues, value: string) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (form.tanggal_lahir && form.tanggal_lahir > today) {
      window.alert("Tanggal lahir tidak boleh di masa depan");
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase.from("santri").insert({
        nama_lengkap: form.nama_lengkap,
        tempat_lahir: form.tempat_lahir,
        tanggal_lahir: form.tanggal_lahir,
        asal_sekolah: form.asal_sekolah,
        tingkat: form.tingkat,
        kelas: form.kelas,
        jk: form.jk,
        status_anak: form.status_anak,
        id_kelompok: parseInt(form.id_kelompok, 10),
        iuran,
      });

      if (error) {
        window.alert(error.message);
        return;
      }

      window.alert("Santri berhasil didaftarkan");
      setForm(initialForm);
      setIuran(0);
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Gagal mendaftarkan santri",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-5 sm:px-6">
          <button
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-green-600 hover:text-green-700"
            onClick={() => router.push("/dashboard")}
            type="button"
          >
            Kembali ke Dashboard
          </button>
          <h1 className="text-xl font-bold text-gray-900">
            Pendaftaran Santri
          </h1>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <form
          className="rounded-xl bg-white p-6 shadow-sm sm:p-8"
          onSubmit={handleSubmit}
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className={labelClassName} htmlFor="nama_lengkap">
                Nama lengkap
              </label>
              <input
                className={inputClassName}
                id="nama_lengkap"
                onChange={(event) =>
                  updateField("nama_lengkap", event.target.value)
                }
                required
                value={form.nama_lengkap}
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="tempat_lahir">
                Tempat lahir
              </label>
              <input
                className={inputClassName}
                id="tempat_lahir"
                onChange={(event) =>
                  updateField("tempat_lahir", event.target.value)
                }
                value={form.tempat_lahir}
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="tanggal_lahir">
                Tanggal lahir
              </label>
              <input
                className={inputClassName}
                id="tanggal_lahir"
                max={today}
                onChange={(event) =>
                  updateField("tanggal_lahir", event.target.value)
                }
                type="date"
                value={form.tanggal_lahir}
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="asal_sekolah">
                Asal sekolah
              </label>
              <input
                className={inputClassName}
                id="asal_sekolah"
                onChange={(event) =>
                  updateField("asal_sekolah", event.target.value)
                }
                value={form.asal_sekolah}
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="tingkat">
                Tingkat
              </label>
              <select
                className={inputClassName}
                id="tingkat"
                onChange={(event) => updateField("tingkat", event.target.value)}
                value={form.tingkat}
              >
                <option value="">Pilih tingkat</option>
                <option value="sd">SD</option>
                <option value="smp">SMP</option>
              </select>
            </div>

            <div>
              <label className={labelClassName} htmlFor="kelas">
                Kelas
              </label>
              <input
                className={inputClassName}
                id="kelas"
                onChange={(event) => updateField("kelas", event.target.value)}
                value={form.kelas}
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="jk">
                Jenis kelamin
              </label>
              <select
                className={inputClassName}
                id="jk"
                onChange={(event) => updateField("jk", event.target.value)}
                value={form.jk}
              >
                <option value="">Pilih jenis kelamin</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className={labelClassName} htmlFor="status_anak">
                Status anak
              </label>
              <select
                className={inputClassName}
                id="status_anak"
                onChange={(event) =>
                  updateField("status_anak", event.target.value)
                }
                value={form.status_anak}
              >
                <option value="">Pilih status</option>
                <option value="reguler">Reguler</option>
                <option value="yatim">Yatim</option>
                <option value="piatu">Piatu</option>
                <option value="yatim_piatu">Yatim piatu</option>
                <option value="tidak_mampu">Tidak mampu</option>
              </select>
            </div>

            <div>
              <label className={labelClassName} htmlFor="id_kelompok">
                Kelompok
              </label>
              <select
                className={inputClassName}
                id="id_kelompok"
                onChange={(event) =>
                  updateField("id_kelompok", event.target.value)
                }
                required
                value={form.id_kelompok}
              >
                <option value="">Pilih kelompok</option>
                {kelompok.map((item, index) => {
                  const rawId = item.id_kelompok ?? item.id;
                  const id =
                    typeof rawId === "number" || typeof rawId === "string"
                      ? String(rawId)
                      : "";
                  const rawName = item.nama_kelompok ?? item.nama;
                  const name =
                    typeof rawName === "string"
                      ? rawName
                      : `Kelompok ${id || index + 1}`;

                  return (
                    <option key={`${id}-${index}`} value={id}>
                      {name}
                    </option>
                  );
                })}
              </select>
              {kelompokError && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  Gagal memuat kelompok: {kelompokError}
                </p>
              )}
            </div>

            <div className="flex items-end">
              <p className="text-lg font-semibold text-gray-900">
                Iuran: Rp {iuran.toLocaleString("id-ID")}
              </p>
            </div>
          </div>

          <button
            className="mt-7 w-full rounded-lg bg-[#16a34a] px-5 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Mendaftarkan..." : "Daftarkan Santri"}
          </button>
        </form>
      </section>
    </main>
  );
}
