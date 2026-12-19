import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Navigation } from "@/components/Navigation";
import { SITE_TITLE, SOCIAL } from "@/lib/site";
import "./globals.css";
import "./shelf.css";

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SOCIAL
    ? "서야모에서 올해의 게임을 뽑고, 카드뉴스로 게임을 찾고, 보드게임 대여와 참깨하우스 예약을 신청하세요."
    : "소장 보드게임 목록 · 자료실",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: SITE_TITLE },
  icons: { icon: "/club/dice.svg" },
};
export const viewport: Viewport = { themeColor: "#fffaf0", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="flex min-h-dvh flex-col antialiased">
        <a href="#content" className="sr-only focus:not-sr-only focus:bg-panel focus:p-3">본문 바로가기</a>
        {process.env.NODE_ENV === "development" && process.env.SUPABASE_SERVICE_ROLE_KEY === "local-fixture" && (
          <p className="bg-rating px-4 py-2 text-center text-xs font-bold text-ink">로컬 미리보기 · 실제 신청이나 알림은 전달되지 않아요. 테스트용 정보만 입력해 주세요.</p>
        )}
        <Navigation />
        <main id="content" className="flex-1">{children}</main>
        <footer className="mt-10 border-t border-line">
          <div className="wrap flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-ink-dim">
            <span className="display text-lg text-ink">{SITE_TITLE}</span>
            {SOCIAL && <div className="flex flex-wrap gap-4"><Link href="/meetup">모임 요청</Link><Link href="/requests">신청 현황</Link><Link href="/azit#visit">참깨하우스 이용 안내</Link></div>}
            <small>게임 정보 · 보드라이프 / BoardGameGeek</small>
          </div>
        </footer>
      </body>
    </html>
  );
}
