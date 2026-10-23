import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import Link from "next/link";
import "./globals.css";

import { AuthButton } from "@/components/AuthButton";
import { SITE_TITLE, SOCIAL } from "@/lib/site";

const notoKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SOCIAL
    ? "소장 보드게임 목록 · 자료실 · 보드게임 아지트 공간 예약 · 대여 및 모임 신청"
    : "소장 보드게임 목록 · 자료실",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: SITE_TITLE },
};

export const viewport: Viewport = {
  themeColor: "#0e0f11",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className={`${notoKr.variable} antialiased min-h-dvh flex flex-col`}>
        <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
            <Link href="/" className="flex items-center gap-2 font-black tracking-tight">
              <span className="text-xl">🎲</span>
              <span>{SITE_TITLE}</span>
            </Link>
            {SOCIAL && (
              <nav aria-label="주 메뉴" className="flex w-full flex-wrap items-center gap-1 text-sm sm:ml-auto sm:w-auto">
                <Link href="/azit" className="rounded-lg bg-accent/10 px-3 py-1.5 font-bold text-accent transition-colors hover:bg-accent/20">
                  아지트 예약
                </Link>
                <Link
                  href="/collection"
                  className="rounded-lg px-3 py-1.5 text-ink-dim transition-colors hover:bg-panel hover:text-ink"
                >
                  내 카드
                </Link>
                <Link
                  href="/ranking"
                  className="rounded-lg px-3 py-1.5 text-ink-dim transition-colors hover:bg-panel hover:text-ink"
                >
                  랭킹
                </Link>
                <Link
                  href="/requests"
                  className="rounded-lg px-3 py-1.5 text-ink-dim transition-colors hover:bg-panel hover:text-ink"
                >
                  신청 현황
                </Link>
                <AuthButton />
              </nav>
            )}
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-line px-4 py-8 text-center text-xs text-ink-faint">
          데이터 출처 · 보드라이프 / BoardGameGeek
          {SOCIAL && <nav aria-label="운영자 메뉴" className="mt-3 flex justify-center gap-4"><Link href="/collection/import" className="rounded hover:text-ink">컬렉션 관리</Link><Link href="/azit/admin" className="rounded hover:text-ink">예약 관리</Link></nav>}
        </footer>
      </body>
    </html>
  );
}
