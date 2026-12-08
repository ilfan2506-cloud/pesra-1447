"use client";

import type { ReactNode } from "react";
import Header from "@/app/components/Header";
import Sidebar, {
  SidebarProvider,
  useSidebar,
} from "@/app/components/Sidebar";

type LayoutProps = {
  children: ReactNode;
  role: string;
  userName?: string;
};

function LayoutContent({ children, role, userName }: LayoutProps) {
  const { isCollapsed } = useSidebar();

  return (
    <div className="relative min-h-screen overflow-hidden bg-gray-50 font-sans text-gray-900">
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full text-emerald-900/[0.035]"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern
            height="64"
            id="pesra-star-pattern"
            patternUnits="userSpaceOnUse"
            width="64"
          >
            <path
              d="M32 6 38 24 56 18 44 32 56 46 38 40 32 58 26 40 8 46 20 32 8 18 26 24Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <circle cx="32" cy="32" r="2" fill="currentColor" />
          </pattern>
        </defs>
        <rect fill="url(#pesra-star-pattern)" height="100%" width="100%" />
      </svg>

      <div className="relative z-10 min-h-screen">
        <Sidebar role={role} />
        <div
          className={`min-w-0 transition-[margin] duration-300 ease-in-out md:ml-64 ${
            isCollapsed ? "lg:ml-20" : "lg:ml-64"
          }`}
        >
          <Header role={role} userName={userName} />
          <div className="flex-1 pb-20 md:pb-0">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function Layout(props: LayoutProps) {
  return (
    <SidebarProvider>
      <LayoutContent {...props} />
    </SidebarProvider>
  );
}
