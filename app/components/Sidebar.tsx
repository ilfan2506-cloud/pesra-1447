"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type SidebarProps = {
  role: string;
};

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: "⌂" },
  { href: "/daftar", label: "Daftar Santri", icon: "+" },
  { href: "/data", label: "Data Santri", icon: "▤" },
  { href: "/absensi", label: "Absensi", icon: "✓" },
  { href: "/absensi/progres", label: "Progres", icon: "◫" },
];

function NavigationLink({
  href,
  label,
  icon,
  active,
  compact = false,
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`flex items-center rounded-xl font-semibold transition ${
        compact
          ? "min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-2 text-[10px]"
          : "gap-3 px-3 py-3 text-sm"
      } ${
        active
          ? "bg-emerald-700 text-white shadow-md shadow-emerald-950/15"
          : "text-gray-700 hover:bg-emerald-50 hover:text-emerald-900"
      }`}
      href={href}
      title={label}
    >
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center font-bold ${
          compact ? "text-lg leading-none" : "h-6 w-6 text-lg"
        }`}
      >
        {icon}
      </span>
      <span className={compact ? "max-w-full truncate" : ""}>{label}</span>
    </Link>
  );
}

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  function logout() {
    localStorage.removeItem("pesra_user");
    router.replace("/login");
  }

  function isActive(href: string) {
    return href === "/absensi"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-emerald-100 bg-white/90 px-4 py-6 shadow-sm shadow-emerald-950/5 backdrop-blur md:flex">
        <div className="mb-8 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-600 p-5 text-white shadow-lg shadow-emerald-900/15">
          <p className="font-serif text-xs text-amber-300" lang="ar">
            ﷽
          </p>
          <p className="mt-2 text-lg font-extrabold tracking-wide">
            PESRA <span className="text-amber-300">1447</span>
          </p>
          <p className="mt-1 text-xs text-emerald-100">IMFA • 1447 Hijriah</p>
        </div>

        <nav aria-label="Navigasi utama" className="flex flex-col gap-1.5">
          {navigation.map((item) => (
            <NavigationLink
              active={isActive(item.href)}
              href={item.href}
              icon={item.icon}
              key={item.href}
              label={item.label}
            />
          ))}
        </nav>

        <div className="mt-auto">
          <p className="mb-3 truncate px-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
            {role.replaceAll("_", " ")}
          </p>
          <button
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-gray-700 transition hover:bg-red-50 hover:text-red-700"
            onClick={logout}
            type="button"
          >
            <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center text-lg">
              ↪
            </span>
            Logout
          </button>
        </div>
      </aside>

      <nav
        aria-label="Navigasi mobile"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-emerald-100 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgba(6,78,59,0.08)] backdrop-blur-xl md:hidden"
      >
        {navigation.map((item) => (
          <NavigationLink
            active={isActive(item.href)}
            compact
            href={item.href}
            icon={item.icon}
            key={item.href}
            label={item.label}
          />
        ))}
        <button
          aria-label="Logout"
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold text-gray-700 hover:text-red-700"
          onClick={logout}
          type="button"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ↪
          </span>
          <span>Logout</span>
        </button>
      </nav>
    </>
  );
}
