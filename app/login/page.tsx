"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type LoginUser = {
  username: string;
  role: string;
  [key: string]: unknown;
};

function isLoginUser(value: unknown): value is LoginUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "username" in value &&
    typeof value.username === "string" &&
    "role" in value &&
    typeof value.role === "string"
  );
}

const demoAccounts = [
  { username: "admin", password: "admin123" },
  { username: "ketua", password: "ketua123" },
  { username: "bendahara", password: "bendahara123" },
  { username: "instruktur_putra", password: "instruktur123" },
  { username: "instruktur_putri", password: "instruktur123" },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Gagal masuk. Silakan coba kembali.";
        setError(message);
        return;
      }

      if (!isLoginUser(result)) {
        throw new Error("Respons login tidak valid");
      }

      localStorage.setItem("user", JSON.stringify(result));
      localStorage.setItem("pesra_user", JSON.stringify(result));
      localStorage.setItem("role", result.role);
      localStorage.setItem("username", result.username);
      router.push("/dashboard");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Gagal masuk. Silakan coba kembali.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Masuk</h1>
          <p className="mt-2 text-sm text-gray-600">
            Masuk ke akun Pesra Anda
          </p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label
              className="mb-2 block text-sm font-medium text-gray-700"
              htmlFor="username"
            >
              Username
            </label>
            <input
              autoComplete="username"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              id="username"
              onChange={(event) => setUsername(event.target.value)}
              required
              value={username}
            />
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-gray-700"
              htmlFor="password"
            >
              Password
            </label>
            <input
              autoComplete="current-password"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              id="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <button
            className="w-full rounded-lg bg-[#16a34a] px-4 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="mt-7">
          <p className="mb-3 text-center text-xs font-medium text-gray-500">
            Akun demo — klik untuk mengisi
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {demoAccounts.map((account) => (
              <button
                className="rounded-full border border-gray-200 px-3 py-1.5 text-xs text-gray-700 transition hover:border-green-600 hover:text-green-700"
                key={account.username}
                onClick={() => {
                  setUsername(account.username);
                  setPassword(account.password);
                  setError("");
                }}
                type="button"
              >
                {account.username}
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
