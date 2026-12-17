import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Car, Check, Clock3, Coffee, Dices, MapPin } from "lucide-react";

import { AzitBooking } from "@/components/AzitBooking";
import { SOCIAL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "참깨하우스 · 공간 예약",
  description: "분당 참깨하우스. 이용 가능 시간표를 확인하고 월 이용권 보유자와 함께 공간을 예약하세요.",
};

const address = "경기도 성남시 분당구 돌마로 366번길 8 푸른마을상가 4-5동 1층 120호";

export default function AzitPage() {
  if (!SOCIAL) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink">
        <ArrowLeft size={16} /> 서야모 홈
      </Link>

      <section className="relative mt-4 flex flex-wrap items-center justify-between gap-5 overflow-hidden rounded-3xl border-2 border-ink bg-[#b5e7d7] p-6 shadow-[0_4px_var(--ink)] sm:p-8">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold"><Dices size={18}/> 분당 수내 · 보드게임 공간</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">참깨하우스 예약</h1>
          <p className="mt-3 text-sm font-bold">월 이용권 보유자 1명 이상 동행 · 1인 하루 5,000원 / 월 15,000원</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <a href="#booking" className="club-button">예약하기 <ArrowUpRight size={18}/></a>
          <a href="#rules" className="px-2 py-3 text-sm font-bold underline underline-offset-4">이용 규칙</a>
        </div>
      </section>

      <section id="reservation" className="mt-7">
        <AzitBooking initialNow={new Date().toISOString()} />
      </section>

      <section id="rules" aria-labelledby="rules-title" className="my-10 rounded-[2rem] border border-line bg-[#ffd8bc] p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="text-xs font-black text-accent">예약 전에 30초</p>
            <h2 id="rules-title" className="mt-2 text-2xl font-black tracking-tight">참깨하우스 약속</h2>
            <p className="mt-3 text-sm leading-6 text-ink-dim">모두가 편하게 오래 놀 수 있도록 꼭 필요한 규칙만 모았어요.</p>
          </div>
          <ul className="grid gap-2 text-sm font-bold sm:grid-cols-2">
            {[
              "월 이용권 보유자 1명 이상 동행",
              "예약 접수 후 운영자 확인이 있어야 확정",
              "음식 반입 가능 · 분리수거와 자리 정리",
              "게임 구성품 확인 후 제자리에 보관",
              "00:10–09:00 이용은 운영자 동행 필요",
              "주차는 모임당 1–2대, 신청 후 조율",
            ].map((rule) => <li key={rule} className="flex items-start gap-2 rounded-2xl bg-panel/80 px-3 py-3"><Check size={17} className="mt-0.5 shrink-0 text-accent" />{rule}</li>)}
          </ul>
        </div>
      </section>

      <section id="visit" className="mt-12 scroll-mt-32 border-t border-line pt-8">
        <p className="text-xs font-bold tracking-wider text-accent">방문 전에 확인해 주세요</p>
        <h2 className="mt-2 text-2xl font-black">참깨하우스 이용 안내</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <h3 className="flex items-center gap-2 font-bold"><MapPin size={18} className="text-accent" /> 찾아오시는 길</h3>
            <p className="mt-3 text-sm leading-7">{address}</p>
            <p className="mt-2 text-xs leading-6 text-ink-dim">다른 주소 표기: 경기도 성남시 분당구 수내로 192번길 25 쌍용B상가 120호</p>
            <a href={`https://map.naver.com/p/search/${encodeURIComponent("성남시 분당구 수내로192번길 25")}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-accent hover:underline">네이버 지도에서 보기 <ArrowUpRight size={15} /></a>
          </article>
          <article className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <h3 className="flex items-center gap-2 font-bold"><Clock3 size={18} className="text-accent" /> 이용 시간 · 심야 이용</h3>
            <p className="mt-3 text-sm leading-7 text-ink-dim">월·화 18:00–22:00, 토 09:00–19:00, 일 09:00–12:00를 제외한 시간에 예약을 신청할 수 있어요.</p>
            <p className="mt-2 text-sm leading-7">자정을 넘기는 이용은 별도 안내가 필요해요. <strong className="text-weight">00:10–09:00에는 운영자가 함께 있어야 해요.</strong> 상가 문 관리가 필요해 신청 후 동행 가능 여부를 확인합니다.</p>
          </article>
          <article className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <h3 className="flex items-center gap-2 font-bold"><Coffee size={18} className="text-accent" /> 음식 · 음료 · 보드게임</h3>
            <p className="mt-3 text-sm leading-7 text-ink-dim">외부 음식은 반입할 수 있어요. 식사 후 뒷정리와 분리수거를 부탁드립니다. 냉장고에 물이 있고, 커피 등은 주변에서 사 오시는 걸 권해요.</p>
            <p className="mt-2 text-sm leading-7 text-ink-dim">주변에 컴포즈·공차, 2층에 Various Bean이 있어요. Various Bean은 19시 전에 이용해 주세요.</p>
            <Link href="/rentals" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-accent hover:underline">소장 보드게임 보기 · 게임 대여 신청 <ArrowUpRight size={15} /></Link>
          </article>
          <article className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <h3 className="flex items-center gap-2 font-bold"><Car size={18} className="text-accent" /> 주차 · 마무리</h3>
            <p className="mt-3 text-sm leading-7 text-ink-dim">주차장은 이용 가능하지만 공간이 넉넉하지 않아요. 모임당 1–2대 기준으로 조율하고 있으니 미리 연락해 주세요. 신청서에 남긴 주차 요청도 운영자 확인 후 안내합니다.</p>
            <p className="mt-2 text-sm leading-7 text-ink-dim">이용 후에는 쓰레기를 분리수거하고 자리를 정리해 주세요. 보드게임 구성품도 빠짐없이 확인해 제자리에 넣어 주세요.</p>
          </article>
        </div>
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-xs text-ink-dim">
          <p>예약 변경·취소는 운영자에게 연락해 주세요. 연락처와 메모는 운영자만 확인할 수 있어요.</p>
          <Link href="/azit/admin" className="hover:text-ink hover:underline">운영자 예약 관리 →</Link>
        </div>
      </section>
    </div>
  );
}
