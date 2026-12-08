"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Layout from "@/app/components/Layout";
import { apiRequest } from "@/lib/api-client";

type Kelompok = {
  id: number;
  nama_kelompok: string;
};

type UserAccount = {
  id: string | number;
  username: string;
  role: string;
  kelompok_id?: number | null;
};

const inputClassName =
  "w-full rounded-xl border-2 border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeKelompok(value: unknown): Kelompok | null {
  if (!isRecord(value)) {
    return null;
  }

  const rawId = value.id_kelompok ?? value.id;
  const id =
    typeof rawId === "number"
      ? rawId
      : typeof rawId === "string"
        ? Number(rawId)
        : NaN;
  const rawName = value.nama_kelompok ?? value.nama;

  if (!Number.isSafeInteger(id) || id <= 0 || typeof rawName !== "string") {
    return null;
  }

  return { id, nama_kelompok: rawName };
}

function normalizeUser(value: unknown): UserAccount | null {
  if (
    !isRecord(value) ||
    (typeof value.id !== "string" && typeof value.id !== "number") ||
    typeof value.username !== "string" ||
    typeof value.role !== "string"
  ) {
    return null;
  }

  const rawKelompokId = value.kelompok_id ?? value.id_kelompok;
  const kelompokId =
    typeof rawKelompokId === "number"
      ? rawKelompokId
      : typeof rawKelompokId === "string"
        ? Number(rawKelompokId)
        : null;
  return {
    id: value.id,
    username: value.username,
    role: value.role,
    kelompok_id: Number.isSafeInteger(kelompokId) ? kelompokId : null,
  };
}

function isInstructor(role: string) {
  return role.startsWith("instruktur");
}

export default function PengaturanPage() {
  const router = useRouter();
  const isRedirecting = useRef(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingGroup, setIsSavingGroup] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Kelompok | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupError, setGroupError] = useState("");
  const [passwordAccount, setPasswordAccount] = useState<UserAccount | null>(
    null,
  );
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [switchingAccount, setSwitchingAccount] =
    useState<UserAccount | null>(null);
  const [switchTargetGroup, setSwitchTargetGroup] = useState("");
  const [swapWithExisting, setSwapWithExisting] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const [isSwitchingGroup, setIsSwitchingGroup] = useState(false);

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

    async function checkAdmin() {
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
          isRecord(parsedUser) &&
          typeof parsedUser.role === "string" &&
          parsedUser.role === "admin"
        ) {
          setIsAdmin(true);
        } else {
          router.replace("/dashboard");
        }
      } catch {
        router.replace("/login");
      }
    }

    void checkAdmin();
    return () => {
      isActive = false;
    };
  }, [router]);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }

    let isActive = true;
    async function loadSettings() {
      setIsLoading(true);
      setPageError("");
      try {
        const [groupRows, accountRows] = await Promise.all([
          apiRequest<unknown[]>("/api/kelompok", undefined, handleUnauthorized),
          apiRequest<unknown[]>("/api/users", undefined, handleUnauthorized),
        ]);
        if (!isActive) {
          return;
        }

        setKelompok(
          groupRows
            .map(normalizeKelompok)
            .filter((item): item is Kelompok => item !== null),
        );
        setAccounts(
          accountRows
            .map(normalizeUser)
            .filter((item): item is UserAccount => item !== null),
        );
      } catch (error) {
        if (isActive && !isRedirecting.current) {
          setPageError(
            error instanceof Error ? error.message : "Gagal memuat pengaturan",
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadSettings();
    return () => {
      isActive = false;
    };
  }, [isAdmin, handleUnauthorized]);

  function openAddGroup() {
    setEditingGroup(null);
    setGroupName("");
    setGroupError("");
    setGroupDialogOpen(true);
  }

  function openEditGroup(item: Kelompok) {
    setEditingGroup(item);
    setGroupName(item.nama_kelompok);
    setGroupError("");
    setGroupDialogOpen(true);
  }

  async function saveGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = groupName.trim();
    if (!name) {
      setGroupError("Nama kelompok wajib diisi.");
      return;
    }

    setIsSavingGroup(true);
    setGroupError("");
    try {
      const saved = await apiRequest<unknown>(
        "/api/kelompok",
        {
          method: editingGroup ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(editingGroup ? { id: editingGroup.id } : {}),
            nama_kelompok: name,
          }),
        },
        handleUnauthorized,
      );
      const normalized = normalizeKelompok(saved);
      if (!normalized) {
        throw new Error("Respons kelompok dari server tidak valid.");
      }

      setKelompok((current) =>
        editingGroup
          ? current.map((item) =>
              item.id === normalized.id ? normalized : item,
            )
          : [...current, normalized],
      );
      setGroupDialogOpen(false);
      setNotice(
        editingGroup
          ? "Data kelompok berhasil diperbarui."
          : "Kelompok berhasil ditambahkan.",
      );
    } catch (error) {
      if (!isRedirecting.current) {
        setGroupError(
          error instanceof Error ? error.message : "Gagal menyimpan kelompok",
        );
      }
    } finally {
      setIsSavingGroup(false);
    }
  }

  async function deleteGroup(item: Kelompok) {
    if (!window.confirm(`Hapus kelompok ${item.nama_kelompok}?`)) {
      return;
    }

    setNotice("");
    try {
      await apiRequest<{ deleted: number }>(
        "/api/kelompok",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        },
        handleUnauthorized,
      );
      setKelompok((current) => current.filter((group) => group.id !== item.id));
      setNotice(`Kelompok ${item.nama_kelompok} berhasil dihapus.`);
    } catch (error) {
      if (!isRedirecting.current) {
        window.alert(
          error instanceof Error ? error.message : "Gagal menghapus kelompok",
        );
      }
    }
  }

  function openPasswordDialog(account: UserAccount) {
    setPasswordAccount(account);
    setNewPassword("");
    setShowPassword(false);
    setPasswordError("");
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordAccount) {
      return;
    }
    if (newPassword.trim().length < 6) {
      setPasswordError("Password baru minimal 6 karakter.");
      return;
    }

    setIsSavingPassword(true);
    setPasswordError("");
    try {
      await apiRequest<{ updated: string | number }>(
        "/api/users",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: passwordAccount.id,
            newPassword,
          }),
        },
        handleUnauthorized,
      );
      setPasswordAccount(null);
      setNewPassword("");
      setNotice(`Password akun ${passwordAccount.username} berhasil diubah.`);
    } catch (error) {
      if (!isRedirecting.current) {
        setPasswordError(
          error instanceof Error ? error.message : "Gagal mengganti password",
        );
      }
    } finally {
      setIsSavingPassword(false);
    }
  }

  function openSwitchDialog(account: UserAccount) {
    setSwitchingAccount(account);
    setSwitchTargetGroup("");
    setSwapWithExisting(false);
    setSwitchError("");
  }

  async function saveGroupSwitch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!switchingAccount || !switchTargetGroup) {
      setSwitchError("Pilih kelompok tujuan.");
      return;
    }

    setIsSwitchingGroup(true);
    setSwitchError("");
    try {
      const result = await apiRequest<{
        userId: string | number;
        kelompok_id: number;
        swappedWith: string | number | null;
      }>(
        "/api/users",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: switchingAccount.id,
            targetKelompokId: Number(switchTargetGroup),
            swapWithExisting,
          }),
        },
        handleUnauthorized,
      );

      const oldGroupId = switchingAccount.kelompok_id ?? null;
      setAccounts((current) =>
        current.map((account) => {
          if (String(account.id) === String(result.userId)) {
            return { ...account, kelompok_id: result.kelompok_id };
          }
          if (
            result.swappedWith !== null &&
            String(account.id) === String(result.swappedWith)
          ) {
            return { ...account, kelompok_id: oldGroupId };
          }
          return account;
        }),
      );
      setSwitchingAccount(null);
      setNotice("Penempatan kelompok instruktur berhasil diperbarui.");
    } catch (error) {
      if (!isRedirecting.current) {
        setSwitchError(
          error instanceof Error ? error.message : "Gagal memindahkan kelompok",
        );
      }
    } finally {
      setIsSwitchingGroup(false);
    }
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <Layout role="admin">
      <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <p className="text-sm font-bold text-amber-600">PESRA 1447 · Admin</p>
          <h1 className="mt-1 text-3xl font-extrabold text-emerald-950">
            Pengaturan
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Kelola kelompok serta akun panitia dan instruktur.
          </p>
        </header>

        {pageError && (
          <p
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900"
            role="alert"
          >
            {pageError}
          </p>
        )}
        {notice && (
          <p
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
            role="status"
          >
            {notice}
          </p>
        )}

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-amber-600">Data utama</p>
              <h2 className="mt-1 text-xl font-extrabold text-emerald-950">
                Kelola Kelompok
              </h2>
            </div>
            <button
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800"
              onClick={openAddGroup}
              type="button"
            >
              + Tambah Kelompok
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-emerald-50">
                <tr>
                  {["No", "ID", "Nama Kelompok", "Aksi"].map((heading) => (
                    <th
                      className="px-5 py-3 text-xs font-extrabold uppercase tracking-wide text-emerald-950"
                      key={heading}
                      scope="col"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {isLoading ? (
                  <tr>
                    <td className="px-5 py-8 text-center" colSpan={4}>
                      Memuat kelompok...
                    </td>
                  </tr>
                ) : kelompok.length === 0 ? (
                  <tr>
                    <td className="px-5 py-8 text-center" colSpan={4}>
                      Belum ada data kelompok.
                    </td>
                  </tr>
                ) : (
                  kelompok.map((item, index) => (
                    <tr className="hover:bg-emerald-50/40" key={item.id}>
                      <td className="px-5 py-3">{index + 1}</td>
                      <td className="px-5 py-3 font-semibold">{item.id}</td>
                      <td className="px-5 py-3 font-bold text-gray-900">
                        {item.nama_kelompok}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <button
                            className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                            onClick={() => openEditGroup(item)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-800 hover:bg-red-50"
                            onClick={() => void deleteGroup(item)}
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

        <section className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-amber-600">Akses pengguna</p>
            <h2 className="mt-1 text-xl font-extrabold text-emerald-950">
              Manajemen Akun &amp; Password
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-emerald-50">
                <tr>
                  {["No", "Username", "Role", "Kelompok Tugas", "Aksi"].map((heading) => (
                    <th
                      className="px-5 py-3 text-xs font-extrabold uppercase tracking-wide text-emerald-950"
                      key={heading}
                      scope="col"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {isLoading ? (
                  <tr>
                    <td className="px-5 py-8 text-center" colSpan={5}>
                      Memuat akun...
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td className="px-5 py-8 text-center" colSpan={5}>
                      Belum ada data akun.
                    </td>
                  </tr>
                ) : (
                  accounts.map((account, index) => (
                    <tr className="hover:bg-emerald-50/40" key={String(account.id)}>
                      <td className="px-5 py-3">{index + 1}</td>
                      <td className="px-5 py-3 font-bold text-gray-900">
                        {account.username}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold capitalize text-emerald-950">
                          {account.role.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-700">
                        {account.kelompok_id === null ||
                        account.kelompok_id === undefined
                          ? isInstructor(account.role)
                            ? "Belum ditentukan"
                            : "—"
                          : kelompok.find(
                                (item) => item.id === account.kelompok_id,
                              )?.nama_kelompok ?? `Kelompok ${account.kelompok_id}`}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                            onClick={() => openPasswordDialog(account)}
                            type="button"
                          >
                            Ganti Password
                          </button>
                          {isInstructor(account.role) && (
                            <button
                              className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                              onClick={() => openSwitchDialog(account)}
                              type="button"
                            >
                              Switch Kelompok
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {groupDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4">
            <section
              aria-labelledby="group-dialog-title"
              aria-modal="true"
              className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl"
              role="dialog"
            >
              <p className="text-sm font-bold text-amber-600">PESRA 1447</p>
              <h2
                className="mt-1 text-xl font-extrabold text-emerald-950"
                id="group-dialog-title"
              >
                {editingGroup ? "Edit Kelompok" : "Tambah Kelompok"}
              </h2>
              {groupError && (
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">
                  {groupError}
                </p>
              )}
              <form className="mt-5 space-y-5" onSubmit={saveGroup}>
                <label className="block space-y-1.5 text-sm font-bold text-gray-800">
                  Nama kelompok
                  <input
                    autoFocus
                    className={inputClassName}
                    onChange={(event) => setGroupName(event.target.value)}
                    required
                    value={groupName}
                  />
                </label>
                <div className="flex justify-end gap-3">
                  <button
                    className="rounded-xl border-2 border-gray-300 px-4 py-2.5 font-bold text-gray-800 hover:bg-gray-100"
                    disabled={isSavingGroup}
                    onClick={() => setGroupDialogOpen(false)}
                    type="button"
                  >
                    Batal
                  </button>
                  <button
                    className="rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                    disabled={isSavingGroup}
                    type="submit"
                  >
                    {isSavingGroup ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {passwordAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4">
            <section
              aria-labelledby="password-dialog-title"
              aria-modal="true"
              className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl"
              role="dialog"
            >
              <p className="text-sm font-bold text-amber-600">Manajemen akun</p>
              <h2
                className="mt-1 text-xl font-extrabold text-emerald-950"
                id="password-dialog-title"
              >
                Ganti Password
              </h2>
              <p className="mt-2 text-sm text-gray-700">
                Akun: <span className="font-bold text-gray-950">{passwordAccount.username}</span>
              </p>
              {passwordError && (
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">
                  {passwordError}
                </p>
              )}
              <form className="mt-5 space-y-5" onSubmit={savePassword}>
                <label className="block space-y-1.5 text-sm font-bold text-gray-800">
                  Password baru
                  <div className="flex gap-2">
                    <input
                      autoComplete="new-password"
                      className={inputClassName}
                      minLength={6}
                      onChange={(event) => setNewPassword(event.target.value)}
                      required
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                    />
                    <button
                      className="shrink-0 rounded-xl border-2 border-gray-300 px-3 text-sm font-bold text-gray-800 hover:bg-gray-100"
                      onClick={() => setShowPassword((current) => !current)}
                      type="button"
                    >
                      {showPassword ? "Sembunyikan" : "Tampilkan"}
                    </button>
                  </div>
                </label>
                <p className="text-xs font-medium text-gray-600">
                  Minimal 6 karakter.
                </p>
                <div className="flex justify-end gap-3">
                  <button
                    className="rounded-xl border-2 border-gray-300 px-4 py-2.5 font-bold text-gray-800 hover:bg-gray-100"
                    disabled={isSavingPassword}
                    onClick={() => setPasswordAccount(null)}
                    type="button"
                  >
                    Batal
                  </button>
                  <button
                    className="rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                    disabled={isSavingPassword}
                    type="submit"
                  >
                    {isSavingPassword ? "Menyimpan..." : "Simpan Password"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {switchingAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4">
            <section
              aria-labelledby="switch-dialog-title"
              aria-modal="true"
              className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl"
              role="dialog"
            >
              <p className="text-sm font-bold text-amber-600">PESRA 1447 · Admin</p>
              <h2
                className="mt-1 text-xl font-extrabold text-emerald-950"
                id="switch-dialog-title"
              >
                Switch Kelompok Instruktur
              </h2>
              <p className="mt-2 text-sm text-gray-700">
                Akun:{" "}
                <span className="font-bold text-gray-950">
                  {switchingAccount.username}
                </span>
              </p>
              {switchError && (
                <p
                  className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800"
                  role="alert"
                >
                  {switchError}
                </p>
              )}
              <form className="mt-5 space-y-5" onSubmit={saveGroupSwitch}>
                <label className="block space-y-1.5 text-sm font-bold text-gray-800">
                  Kelompok tujuan
                  <select
                    className={inputClassName}
                    onChange={(event) => setSwitchTargetGroup(event.target.value)}
                    required
                    value={switchTargetGroup}
                  >
                    <option value="">Pilih kelompok</option>
                    {kelompok.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama_kelompok}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-start gap-3 rounded-xl border-2 border-emerald-100 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950">
                  <input
                    checked={swapWithExisting}
                    className="mt-0.5 h-4 w-4 accent-emerald-700"
                    onChange={(event) =>
                      setSwapWithExisting(event.target.checked)
                    }
                    type="checkbox"
                  />
                  <span>
                    Tukar posisi jika kelompok tujuan sudah memiliki instruktur
                  </span>
                </label>
                <div className="flex justify-end gap-3">
                  <button
                    className="rounded-xl border-2 border-gray-300 px-4 py-2.5 font-bold text-gray-800 hover:bg-gray-100"
                    disabled={isSwitchingGroup}
                    onClick={() => setSwitchingAccount(null)}
                    type="button"
                  >
                    Batal
                  </button>
                  <button
                    className="rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                    disabled={isSwitchingGroup || kelompok.length === 0}
                    type="submit"
                  >
                    {isSwitchingGroup ? "Memindahkan..." : "Simpan Penempatan"}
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
