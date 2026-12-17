"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { CheckCircle2, Globe, PencilLine, Search } from "lucide-react";
import { gameKey, type Candidate } from "@/lib/award-tree";
import type { AwardAction, Category } from "@/lib/awards";

type Props = {
  category: Category;
  candidates: Candidate[];
  mine?: Candidate;
  disabled: boolean;
  send: (action: AwardAction) => Promise<void>;
};

export function AwardPicker({ category, candidates, mine, disabled, send }: Props) {
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<Candidate>();
  const [remote, setRemote] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState("");
  const request = useRef<AbortController | null>(null);
  const title = query.trim();
  const needle = gameKey(title);
  const local = candidates.filter(g => !needle || gameKey(g.name).includes(needle) || gameKey(g.english).includes(needle));
  const matches = Array.from(new Map([...local, ...remote].map(g => [g.id, g])).values());
  const exact = candidates.find(g => gameKey(g.name) === needle || gameKey(g.english) === needle
    || (g.series && gameKey(g.english).includes(needle)));
  const selected = choice ?? (!title ? mine : undefined);

  function change(value: string) {
    request.current?.abort();
    setSearching(false);
    setStatus("");
    setRemote([]);
    setChoice(undefined);
    setQuery(value);
  }

  async function search() {
    if (title.length < 2 || searching) return;
    const controller = new AbortController();
    request.current = controller;
    setSearching(true);
    setStatus("");
    try {
      const res = await fetch(`/api/awards/search?q=${encodeURIComponent(title)}`, { signal: controller.signal });
      const json = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) { setStatus(json.error || "외부 검색을 다시 시도해주세요."); return; }
      const found = (json.candidates as Candidate[]).filter(g =>
        category !== "mystery" || g.mystery || g.id.startsWith("bgdb-"));
      setRemote(found.filter(g => category !== "mystery" || !g.groupId));
      setStatus(found.length
        ? category === "mystery" ? "외부 검색은 모든 장르를 포함해요. 머더 미스터리 작품을 골라주세요." : "외부 검색 결과를 추가했어요."
        : "외부 검색 결과가 없어요. 영문 이름으로 검색하거나 직접 적어주세요.");
    } catch {
      if (!controller.signal.aborted) setStatus("외부 검색에 연결할 수 없어요. 제목을 직접 적을 수 있어요.");
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  const manual = selected?.id.startsWith("title-");
  return <>
    <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); void search(); }}>
      <label className="relative min-w-0 flex-1">
        <Search className="absolute top-3.5 left-3 text-ink-faint" size={19}/>
        <input type="search" className="w-full rounded-xl border border-line bg-panel py-3 pr-2 pl-10" placeholder="한글명 또는 영문명" maxLength={90}
          aria-label="투표할 게임 검색" value={query} onChange={e => change(e.target.value)}/>
      </label>
      <button disabled={title.length < 2 || title.length > 80 || searching}
        className="flex shrink-0 items-center gap-1 rounded-xl bg-ink px-3 text-sm font-bold text-white disabled:opacity-55">
        <Globe size={16}/>{searching ? "검색 중" : "외부 검색"}
      </button>
    </form>
    <p className="mt-2 text-xs leading-5 text-ink-dim" role="status">{status ||
      <>후보에 없으면 영문명으로 <a href="https://theboardgamedb.com/" target="_blank" rel="noreferrer" className="underline">BGDB</a>에서 검색하거나 제목을 직접 적어주세요.</>}</p>
    <div className="my-3 max-h-80 overflow-y-auto overscroll-contain" role="group" aria-label="투표 후보">
      {matches.map(g => <button type="button" key={g.id} aria-pressed={selected?.id === g.id}
        onClick={() => setChoice(g)}
        className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left font-bold hover:bg-panel-2 focus-visible:-outline-offset-3 aria-pressed:bg-[#cff1de]">
        <Image src={g.image} unoptimized={g.image.startsWith("https://")} width={46} height={46} alt="" className="size-12 rounded-lg object-contain"
          onError={e => { e.currentTarget.srcset = ""; if (!e.currentTarget.src.endsWith("/club/dice.svg")) e.currentTarget.src = "/club/dice.svg"; }}/>
        <span className="min-w-0 flex-1">{g.name}
          <small className="block text-xs font-medium text-ink-dim">{g.year ? g.year + " · " : ""}{g.slug ? "서야모 소장" : g.id.startsWith("bgdb-") ? "BGDB" : "자유 후보"}</small>
        </span>
        {selected?.id === g.id && <CheckCircle2 className="text-[#185042]" size={22}/>}
      </button>)}
      {!matches.length && !searching && <p className="p-4 text-center text-sm text-ink-dim">이 부문에 일치하는 후보가 없어요.</p>}
    </div>
    {needle && !exact && !remote.some(g => gameKey(g.name) === needle) &&
      <button className="flex w-full items-center gap-2 rounded-xl border border-dashed border-ink bg-bg p-3 text-left text-sm font-bold aria-pressed:bg-[#cff1de]"
        aria-pressed={choice?.id === "title-new"} type="button"
        onClick={() => setChoice({ id:"title-new", name:title, slug:"", english:"", image:"/club/dice.svg" })}>
        <PencilLine size={17} className="shrink-0"/>‘{title}’ 직접 후보로 올리기
      </button>}
    <p className="py-3 font-bold">{selected ? selected.name : "마음에 드는 게임을 골라주세요."}</p>
    {manual && <p className="mb-3 text-sm text-ink-dim">입력한 제목이 공개되고, 트리에는 제목표가 달려요.</p>}
    <button className="club-button w-full disabled:opacity-60" disabled={disabled || !selected || selected.id === mine?.id} onClick={async () => {
      if (!selected) return;
      await send(manual ? { action:"nominate", category, title:selected.name } : { action:"vote", category, gameId:selected.id });
    }}>
      {mine ? selected?.id === mine.id ? "투표 완료" : "이 부문 투표 바꾸기" : "투표하고 트리에 걸기"}
    </button>
  </>;
}
