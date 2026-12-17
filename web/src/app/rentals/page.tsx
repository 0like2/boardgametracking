import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Settings } from "lucide-react";

import { RentalBrowser } from "@/components/RentalBrowser";
import { games } from "@/lib/games";
import { SOCIAL } from "@/lib/site";

export const metadata: Metadata = {
  title: "보드게임 대여 · 서야모",
  description: "소장 보드게임의 대여 가능 여부를 확인하고 예약을 신청합니다.",
};

export default async function RentalsPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string }>;
}) {
  if (!SOCIAL) notFound();
  const { game } = await searchParams;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink">
          <ArrowLeft size={16} /> 서야모 홈
        </Link>
        <Link href="/rentals/admin" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-faint hover:text-ink">
          <Settings size={14} /> 대여 관리
        </Link>
      </div>

      <header className="mt-5 rounded-3xl border border-line bg-rating p-6 text-ink sm:p-9">
        <p className="text-xs font-black tracking-[0.14em]">GAME LIBRARY</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">오늘은 어떤 게임을 빌릴까요?</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 sm:text-base">
          대여 중인 날짜를 확인하고 원하는 기간을 신청해 주세요. 운영자가 확인하면 연락드려요.
        </p>
      </header>

      <RentalBrowser games={games} initialSlug={game} />
    </div>
  );
}
