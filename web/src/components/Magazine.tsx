"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useEffect } from "react";
import { ArrowUpRight, ArrowLeft, ArrowRight, Layers, X } from "lucide-react";
import slides from "../../data/magazine.json";

const issues = [
  { id: 0, theme: "인터랙션", title: "내 차례도 아닌데 왜 이렇게 바빠?", color: "#ffe16a" },
  { id: 5, theme: "운 시험하기", title: "딱 하나만 더 뽑을까?", color: "#b5e7d7" },
  { id: 4, theme: "크툴루 신화", title: "제정신으로 끝낼 수 있어?", color: "#c9bcfa" },
  { id: 3, theme: "협력 게임 ②", title: "저걸 다 막으라고?", color: "#ffb485" },
  { id: 2, theme: "약전략", title: "전략이 어렵다고?", color: "#fed6d9" },
  { id: 1, theme: "협력 게임 ①", title: "말 안 해도 통하는 사이?", color: "#b0d9ff" },
];

export function Magazine({ archive = false }: { archive?: boolean }) {
  const rail = useRef<HTMLDivElement>(null);
  const [issue, setIssue] = useState<typeof issues[number] | null>(null);
  const Heading = archive ? "h1" : "h2";
  function step(dir: number) {
    const node = rail.current!;
    const end = node.scrollWidth - node.clientWidth;
    const width = node.children[1].getBoundingClientRect().left - node.children[0].getBoundingClientRect().left;
    const left = dir > 0 && node.scrollLeft >= end - 2 ? 0 : dir < 0 && node.scrollLeft < 2 ? end : node.scrollLeft + dir * width;
    node.scrollTo({ left });
  }
  return (
    <section className="magazine" aria-label="서야모 매거진">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <Heading className="display flex items-center gap-2 text-[clamp(23px,3vw,32px)]"><Layers className="-rotate-12" fill="#ffe16a" strokeWidth={2.3} size={30}/>서야모 매거진</Heading>
        {!archive && <div className="flex items-center gap-2">
          <Link href="/magazine" className="mr-2 flex items-center gap-1 text-sm font-bold hover:underline">전체 보기 <ArrowUpRight size={15}/></Link>
          <button className="circle-btn max-sm:hidden" aria-label="이전 카드뉴스" onClick={() => step(-1)}><ArrowLeft size={19}/></button>
          <button className="circle-btn max-sm:hidden" aria-label="다음 카드뉴스" onClick={() => step(1)}><ArrowRight size={19}/></button>
        </div>}
      </div>
      <div ref={rail} className={archive ? "mag-grid" : "mag-rail no-scrollbar"}>
        {issues.map(item => (
          <button key={item.id} className="issue" aria-haspopup="dialog" onClick={() => setIssue(item)}>
            <span className="cover-art" style={{ backgroundColor: item.color }}>
              <span className="edition">{item.theme} · Vol. 0{item.id || 1}</span>
              {[1, 2, 3].map(n => <Image key={n} unoptimized src={`/club/${item.id}/box${n}.webp`} alt="" width={145} height={145} className={`box-${n}`} />)}
            </span>
            <span className="issue-title">{item.title}<ArrowUpRight size={18}/></span>
          </button>
        ))}
      </div>
      {issue && <Reader issue={issue} close={() => setIssue(null)} />}
    </section>
  );
}

function Reader({ issue, close }: { issue: typeof issues[number]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const pages = slides[issue.id];
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { el.close(); document.body.style.overflow = overflow; };
  }, []);
  function go(n: number) {
    const node = strip.current!;
    node.scrollTo({left: node.clientWidth * n});
  }
  return (
    <dialog ref={dialog} className="reader" aria-label={issue.title} onCancel={close}
      onClick={e => { if (e.target === dialog.current) close(); }}
      onKeyDown={e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          go(index + (e.key === "ArrowRight" ? 1 : -1));
        }
      }}>
      <div>
        <div className="flex items-center justify-between gap-3 pb-3 text-white">
          <strong>{issue.theme} · Vol. 0{issue.id || 1}</strong>
          <button aria-label="카드뉴스 닫기" onClick={close} className="p-2"><X /></button>
        </div>
        <div className="reader-strip no-scrollbar" ref={strip} onScroll={e => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {pages.map((label,i) => (
            <Image key={i} alt={label} unoptimized width={1080} height={1350} src={`/club/${issue.id}/${i+1}.webp`} />
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 pt-4">
          <button className="circle-btn" onClick={() => go(index-1)} disabled={index === 0} aria-label="이전 장"><ArrowLeft size={21}/></button>
          <span className="tnum font-bold text-white" aria-live="polite">{index+1} / {pages.length}</span>
          <button className="circle-btn" onClick={() => go(index+1)} disabled={index === pages.length-1} aria-label="다음 장"><ArrowRight size={21}/></button>
        </div>
      </div>
    </dialog>
  );
}
