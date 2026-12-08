"use client";

import { SidebarToggle, useSidebar } from "@/app/components/Sidebar";

type HeaderProps = {
  role: string;
  userName?: string;
};

const roleLabels: Record<string, string> = {
  admin: "Administrator",
  ketua: "Ketua",
  bendahara: "Bendahara",
  instruktur_putra: "Instruktur Putra",
  instruktur_putri: "Instruktur Putri",
};

export default function Header({ role, userName }: HeaderProps) {
  const { isCollapsed, toggleSidebar } = useSidebar();

  return (
    <header className="sticky top-0 z-30 border-b border-emerald-100/80 bg-white/85 shadow-sm shadow-emerald-950/5 backdrop-blur-xl">
      <div className="flex min-h-[4.5rem] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <SidebarToggle
            className="mr-1"
            isCollapsed={isCollapsed}
            onClick={toggleSidebar}
          />
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-500 text-sm font-black text-white shadow-md shadow-emerald-900/15"
          >
            P
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-wide text-emerald-900">
              PESRA <span className="text-amber-500">1447</span>
            </p>
            <p className="hidden text-[11px] text-gray-600 sm:block">
              Pesantren Ramadhan IMFA
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {userName && (
            <p className="hidden max-w-48 truncate text-sm font-medium text-gray-700 lg:block">
              {userName}
            </p>
          )}
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900">
            {roleLabels[role] ?? role}
          </span>
          <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 sm:inline-flex">
            <span aria-hidden="true" className="text-amber-500">
              ☾
            </span>
            1447 H
          </span>
        </div>
      </div>
    </header>
  );
}
