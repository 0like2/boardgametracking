import Link from "next/link";
import { notFound } from "next/navigation";
import { MysteryArt } from "@/components/MysteryArt";
import { MysteryShelf } from "@/components/MysteryShelf";
import { games, coverSrc, playersText, timeText } from "@/lib/games";
import { SOCIAL } from "@/lib/site";

export const metadata = {
  title: "머미 서재 · 서야모",
  description: "서야모가 소장한 머더 미스터리와 스포일러 없는 운영자 리뷰를 만나보세요.",
};

export default async function MysteryPage({ searchParams }: { searchParams: Promise<{ game?: string }> }) {
  if (!SOCIAL) notFound();
  const { game } = await searchParams;
  const titles = games.filter(g => g.mysteryNo != null)
    .map(g => ({
      no: g.mysteryNo!, series: g.mysterySeries,
      id: g.id, name: g.nameKr, english: g.nameEn, source: g.boardlifeUrl, slug: g.slug, image: coverSrc(g), players: playersText(g),
      min: g.minPlayers, max: g.maxPlayers, duration: timeText(g),
    }))
    .sort((a, b) => a.no - b.no || a.id.localeCompare(b.id));
  const count = new Set(titles.map(t => t.no)).size;

  return (
    <div className="wrap py-7">
      <section className="grid items-center overflow-hidden rounded-[28px] border-2 border-ink bg-[#d8ceff] shadow-[0_5px_var(--ink)] md:grid-cols-[1.15fr_1fr]">
        <div className="px-6 pt-7 md:py-8 md:pl-10 lg:pl-14">
          <span className="inline-block -rotate-2 rounded-md border-2 border-ink bg-rating px-3 py-1 text-sm font-black">머더 미스터리 · 소장 {count}개</span>
          <h1 className="my-3 text-5xl leading-tight sm:text-6xl">머미 서재</h1>
          <p className="font-bold leading-7">오늘은 몇 명이 사건을 풀까요?</p>
          <p className="mt-1 text-sm leading-6">‘운명의 세 여신’은 한 묶음으로 표시해요. 세 편의 리뷰는 각각 열어볼 수 있어요.</p>
          <Link href="/awards?category=mystery#ballot" className="mt-4 inline-flex rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-bold hover:bg-rating">
            올해의 머미 투표하기 ↗
          </Link>
        </div>
        <div className="mx-auto w-[78%] self-end md:w-full"><MysteryArt /></div>
      </section>
      <MysteryShelf titles={titles} count={count} initialSlug={game} />
    </div>
  );
}
