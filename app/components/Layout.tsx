"use client";

import type { ReactNode } from "react";
import Header from "@/app/components/Header";
import Sidebar from "@/app/components/Sidebar";

type LayoutProps = {
  children: ReactNode;
  role: string;
  userName?: string;
};

export default function Layout({ children, role, userName }: LayoutProps) {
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

      <div className="relative z-10 flex min-h-screen">
        <Sidebar role={role} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header role={role} userName={userName} />
          <div className="flex-1 pb-20 md:pb-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
