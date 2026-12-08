"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type SidebarContextValue = {
  isCollapsed: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

type SidebarProviderProps = {
  children: ReactNode;
};

export function SidebarProvider({ children }: SidebarProviderProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadPreference() {
      await Promise.resolve();

      if (!isActive) {
        return;
      }

      setIsCollapsed(
        window.localStorage.getItem("pesra_sidebar_collapsed") === "true",
      );
      setPreferenceLoaded(true);
    }

    void loadPreference();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (preferenceLoaded) {
      window.localStorage.setItem(
        "pesra_sidebar_collapsed",
        String(isCollapsed),
      );
    }
  }, [isCollapsed, preferenceLoaded]);

  function toggleSidebar() {
    setIsCollapsed((current) => !current);
  }

  return (
    <SidebarContext.Provider value={{ isCollapsed, toggleSidebar }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const context = useContext(SidebarContext);

  if (!context) {
    throw new Error("useSidebar must be used within SidebarProvider");
  }

  return context;
}

type SidebarProps = {
  role: string;
};

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: "⌂" },
  { href: "/daftar", label: "Daftar Santri", icon: "+" },
  { href: "/data", label: "Data Santri", icon: "▤" },
  { href: "/absensi", label: "Absensi", icon: "✓" },
  { href: "/absensi/progres", label: "Progres", icon: "◫" },
  { href: "/pengaturan", label: "Pengaturan", icon: "⚙" },
];

function NavigationLink({
  href,
  label,
  icon,
  active,
  compact = false,
  isCollapsed = false,
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  compact?: boolean;
  isCollapsed?: boolean;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`flex items-center rounded-xl font-semibold transition-all duration-300 ease-in-out ${
        compact
          ? "min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-2 text-[10px]"
          : `gap-3 px-3 py-3 text-sm ${
              isCollapsed ? "lg:justify-center lg:px-0" : ""
            }`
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
      <span className={isCollapsed && !compact ? "lg:hidden" : ""}>
        {label}
      </span>
    </Link>
  );
}

function ChevronIcon({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d={isCollapsed ? "m9 18 6-6-6-6" : "m15 18-6-6 6-6"} />
    </svg>
  );
}

type SidebarToggleProps = {
  isCollapsed: boolean;
  onClick: () => void;
  className?: string;
};

export function SidebarToggle({
  isCollapsed,
  onClick,
  className = "",
}: SidebarToggleProps) {
  const label = isCollapsed ? "Perluas sidebar" : "Ciutkan sidebar";

  return (
    <button
      aria-label={label}
      aria-pressed={isCollapsed}
      className={`hidden h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-800 shadow-sm transition hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 lg:inline-flex ${className}`}
      onClick={onClick}
      title={label}
      type="button"
    >
      <ChevronIcon isCollapsed={isCollapsed} />
    </button>
  );
}

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isCollapsed, toggleSidebar } = useSidebar();
  const visibleNavigation = navigation.filter(
    (item) => item.href !== "/pengaturan" || role === "admin",
  );

  async function logout() {
    try {
      const response = await fetch("/api/logout", { method: "POST" });

      if (!response.ok) {
        throw new Error("Gagal mengakhiri sesi. Silakan coba kembali.");
      }

      localStorage.removeItem("user");
      localStorage.removeItem("pesra_user");
      localStorage.removeItem("role");
      localStorage.removeItem("username");
      router.replace("/login");
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Gagal mengakhiri sesi. Silakan coba kembali.",
      );
    }
  }

  function isActive(href: string) {
    return href === "/absensi"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <aside
        className={`fixed left-0 top-0 z-20 hidden h-screen flex-col border-r border-emerald-100 bg-white/90 py-6 shadow-sm shadow-emerald-950/5 backdrop-blur transition-all duration-300 ease-in-out md:flex ${
          isCollapsed
            ? "w-64 px-4 lg:w-20 lg:px-3"
            : "w-64 px-4 lg:w-64"
        }`}
      >
        <div className="mb-3 flex justify-end">
          <SidebarToggle
            isCollapsed={isCollapsed}
            onClick={toggleSidebar}
          />
        </div>

        <div
          className={`relative mb-8 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-600 text-white shadow-lg shadow-emerald-900/15 transition-all duration-300 ease-in-out ${
            isCollapsed
              ? "p-5 lg:justify-center lg:p-3"
              : "p-5"
          }`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-lg font-black text-amber-300 ring-1 ring-white/20">
            P
          </span>
          <div className={isCollapsed ? "lg:hidden" : ""}>
            <p className="font-serif text-xs text-amber-300" lang="ar">
              ﷽
            </p>
            <p className="mt-1 whitespace-nowrap text-lg font-extrabold tracking-wide">
              PESRA <span className="text-amber-300">1447</span>
            </p>
            <p className="mt-1 whitespace-nowrap text-xs text-emerald-100">
              IMFA • 1447 Hijriah
            </p>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex flex-col gap-1.5">
          {visibleNavigation.map((item) => (
            <NavigationLink
              active={isActive(item.href)}
              href={item.href}
              icon={item.icon}
              isCollapsed={isCollapsed}
              key={item.href}
              label={item.label}
            />
          ))}
        </nav>

        <div className="mt-auto">
          <p
            className={`mb-3 truncate px-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${
              isCollapsed ? "lg:hidden" : ""
            }`}
          >
            {role.replaceAll("_", " ")}
          </p>
          <button
            aria-label="Logout"
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-gray-700 transition hover:bg-red-50 hover:text-red-700 ${
              isCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
            onClick={logout}
            title="Logout"
            type="button"
          >
            <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center text-lg">
              ↪
            </span>
            <span className={isCollapsed ? "lg:hidden" : ""}>Logout</span>
          </button>
        </div>
      </aside>

      <nav
        aria-label="Navigasi mobile"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-emerald-100 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgba(6,78,59,0.08)] backdrop-blur-xl md:hidden"
      >
        {visibleNavigation.map((item) => (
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
