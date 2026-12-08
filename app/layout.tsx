import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PESRA 1447 - Pesantren Ramadhan",
  description: "Sistem Manajemen Santri Pesantren Ramadhan 1447H - IMFA",
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Crect width=%2264%22 height=%2264%22 rx=%2216%22 fill=%22%23065f46%22/%3E%3Cpath d=%22m32 9 5 15 15-5-10 13 10 13-15-5-5 15-5-15-15 5 10-13-10-13 15 5z%22 fill=%22%23fbbf24%22/%3E%3C/svg%3E",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-gray-50 font-sans text-gray-900">
        {children}
      </body>
    </html>
  );
}
