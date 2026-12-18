"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AwardPicker } from "./AwardPicker";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, Gift, MessageCircleHeart, Search, Trophy, Vote } from "lucide-react";
import { categories, type AwardAction, type AwardBoard, type Category } from "@/lib/awards";

import { gameLink, mysteryBallot, treePage, type Candidate } from "@/lib/award-tree";
import { HolidayArt } from "./HolidayArt";

const sections = {
  game: { title: "올해의 보드게임", short: "보드게임", icon: Trophy, caption: "올해 가장 기억에 남는 한 판을 골라주세요." },
  mystery: { title: "올해의 머더 미스터리", short: "머미", icon: Search, caption: "올해 가장 몰입했던 사건에 한 표를 남겨주세요." },
  wish: { title: "내년에 해보고 싶은 게임", short: "내년 기대작", icon: Gift, caption: "내년에 친구들과 함께 펼치고 싶은 게임은 뭔가요?" },
} as const;
const input = "min-w-0 w-full rounded-xl border border-line bg-panel px-4 py-3 text-base";
const panel = "min-w-0 rounded-3xl border-2 border-ink bg-panel p-5 shadow-[0_4px_var(--ink)] sm:p-7";
export function Awards({ candidates: catalog, home = false, initial = "game", initialQuery }: { candidates: Candidate[]; home?: boolean; initial?: Category; initialQuery?: string }) {
  const [category, setCategory] = useState<Category>(initial);
  const section = sections[category];
  const path = `/awards?category=${category}`;
  const [page, setPage] = useState(0);
  const tree = useRef<HTMLElement>(null);
  const [board, setBoard] = useState<AwardBoard>();
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ area: "", text: "" });
  const [message, setMessage] = useState("");
  const [nickname, setNickname] = useState("");
  const [includeGame, setIncludeGame] = useState(false);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++version.current;
    try {
      const response = await fetch("/api/awards", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const result: AwardBoard = await response.json();
      if (version.current === id) { setBoard(result); setOffline(false); return result; }
    } catch { if (version.current === id) setOffline(true); }
  }, []);
  useEffect(() => {
    const initial = setTimeout(refresh, 0);
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 12000);
    window.addEventListener("focus", refresh);
    return () => { clearTimeout(initial); clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [refresh]);

  async function send(action: AwardAction) {
    if (busy) return;
    setBusy(true);
    const area = action.action === "vote" || action.action === "nominate" ? "vote" : "wall";
    setFeedback({ area, text: "저장하고 있어요…" });
    try {
      const response = await fetch("/api/awards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
      const result = await response.json();
      if (!response.ok || !result.ok) { setFeedback({area,text:result.error || "저장하지 못했어요."}); return; }
      if (action.action === "message") setMessage("");
      if (area === "vote") setPage(0);
      setFeedback({ area, text: area === "vote" ? "내 한 표를 반영했어요!" : action.action === "hide" ? "글을 숨겼어요." : "한마디를 게시했어요!" });
      const latest = await refresh();
      if (area === "vote" && latest?.ballots[category].mine === result.gameId) {
        tree.current?.focus({ preventScroll: true });
        tree.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    } catch { setFeedback({area,text:"저장 여부를 확인하지 못했어요. 새로고침 후 확인해 주세요."}); }
    finally { setBusy(false); }
  }

  const all = [...catalog, ...(board?.nominees ?? [])];
  const candidates = category === "mystery" ? mysteryBallot(all) : all;
  const ballot = board?.ballots[category];
  const mine = candidates.find(c => c.id === ballot?.mine);
  const results = candidates.map(c => ({...c,count:ballot?.votes[c.id] ?? 0})).filter(c => c.count).sort((a,b) => b.count-a.count);
  const total = results.reduce((sum, c) => sum+c.count, 0);
  const disabled = busy || !board || offline;
  const { gifts, pages, current } = treePage(results, ballot?.mine ?? null, page);
  const tabs = <div role="group" aria-label="투표 부문" className="award-tabs">
    {categories.map(key => {
      const item = sections[key];
      const Icon = item.icon;
      return <button key={key} type="button" disabled={busy} aria-label={item.title} aria-pressed={category === key}
        onClick={() => {
          setCategory(key); setPage(0); setFeedback({area:"",text:""}); setIncludeGame(false);
          if (!home) window.history.replaceState(null, "", `/awards?category=${key}`);
        }}>
        <Icon className="hidden shrink-0 sm:block" size={18}/>
        <span className="hidden md:inline">{item.title}</span><span className="md:hidden">{item.short}</span>
        {board?.ballots[key].mine && <CheckCircle2 size={16} aria-label="투표 완료"/>}
      </button>;
    })}
  </div>;
  const hero = (
    <section id="tree" ref={tree} tabIndex={-1} className="holiday" aria-labelledby="ballot-title">
      <div className="holiday-copy">
        <span className="award-label"><Trophy size={18} strokeWidth={2.6}/> 2026 서야모 어워즈</span>
        <h1 id="ballot-title">{category === "mystery" ? <>올해 최고의<br/><span>머더 미스터리?</span></> :
          category === "wish" ? <>내년에 꼭<br/><span>해보고 싶은 게임?</span></> :
          home ? <>올해 최고의<br/><span>보드게임은?</span></> : <>올해의 보드게임<br/><span>투표 트리</span></>}</h1>
        <p aria-live="polite">{offline ? "트리의 최신 투표를 불러오지 못했어요." : mine
          ? <>내가 건 선물은 <strong className="text-rating">{mine.name}</strong>!<br/>노란 리본을 찾아보세요. 선물의 숫자는 득표수예요.</>
          : <>{section.caption}<br/>고른 게임이 선물처럼 트리에 걸려요.</>}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link className="club-button" href={home ? path + "#ballot" : "#ballot"}>{mine ? "내 투표 바꾸기" : "투표하러 가기"} <ArrowRight size={19}/></Link>
          <Link className="inline-flex items-center gap-1 text-sm font-bold text-white hover:underline" href={home ? path + "#results" : "#results"}>득표 현황 <ArrowUpRight size={16}/></Link>
        </div>
        {pages > 1 && <div className="mt-5 flex items-center gap-3 text-sm font-bold">
          <button className="circle-btn" aria-label="이전 선물" onClick={() => setPage((current + pages - 1) % pages)}><ArrowLeft size={18}/></button>
          <span aria-live="polite">선물 {current + 1} / {pages}</span>
          <button className="circle-btn" aria-label="다음 선물" onClick={() => setPage((current + 1) % pages)}><ArrowRight size={18}/></button>
        </div>}
      </div>
      <HolidayArt key={category} gifts={gifts} mine={ballot?.mine ?? null} resultsHref={home ? path + "#results" : "#results"} />
    </section>
  );
  if (home) return <>{hero}{tabs}</>;
  return <div className="wrap pb-8">
    {hero}
    {tabs}
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
      <span>소장 여부와 관계없이 부문마다 한 표씩 · 같은 브라우저에서 변경 가능</span>
      <a className="text-accent hover:underline" href="#wall">연말 한마디 남기기 ↓</a>
    </div>
    {board?.preview && <p className="mt-5 text-sm text-ink-dim">로컬 미리보기 · 여기서 남긴 표와 한마디는 운영 사이트에 반영되지 않아요.</p>}
    {offline && <p role="alert" className="mt-5 rounded-xl bg-orange-100 p-4 text-weight">실시간 집계에 연결할 수 없어요. <button className="font-bold underline" onClick={refresh}>다시 시도</button></p>}
    <div className="my-6 grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
      <section id="ballot" className={panel} aria-label={section.title + " 투표"}>
        <h2 className="display flex items-center gap-2 text-2xl"><Vote/>{section.title}</h2>
        {category === "mystery" && <p className="mt-2 text-sm font-bold text-ink-dim">
          서야모 소장 {candidates.filter(c => c.mysteryNo).length}개 · 운명의 세 여신은 한 후보로 투표해요.
        </p>}
        <AwardPicker key={category + (mine?.id ?? "")} candidates={candidates} category={category} initialQuery={category === initial ? initialQuery : undefined} mine={mine} disabled={disabled} send={send} />
        <p role="status" className="mt-3 text-sm text-accent">{feedback.area === "vote" && feedback.text}</p>
      </section>
      <section id="results" className={panel}>
        <h2 className="display flex items-center gap-2 text-2xl"><Trophy fill="#ffe16a"/>{section.short} 득표 현황</h2>
        <p className="mt-2 text-sm text-ink-dim">{offline ? "최근 집계 확인 불가" : !board ? "불러오는 중…" : `총 ${total}표 · 12초마다 갱신`}</p>
        {board && !offline && !total && <p className="mt-6 rounded-2xl bg-bg p-6 text-center font-bold">아직 투표가 없어요. 첫 표를 남겨 주세요!</p>}
        <ol className="mt-5 max-h-[440px] space-y-5 overflow-y-auto">
          {results.map((c,i) => <li className="flex items-center gap-3" key={c.id}>
            <b className="w-5 text-center">{1 + results.findIndex(r => r.count === c.count)}</b>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex justify-between gap-2 font-bold">{c.slug || c.source ? <Link className="hover:underline" href={gameLink(c)}>{c.name}</Link> : <span>{c.name}</span>}<span className="shrink-0">{c.count}표</span></div>
              <div className="h-3 rounded-full bg-panel-2"><div style={{width:(100*c.count/total)+"%",background:["#ffc737","#75ccb4","#b9a8ed"][i] ?? "#9594c9"}} className="h-full rounded-full"/></div>
            </div>
          </li>)}
        </ol>
        <a className="mt-6 flex items-center gap-2 font-bold text-accent" href="#wall"><MessageCircleHeart size={20}/>친구들의 한마디 보기 ↓</a>
      </section>
    </div>
    <section id="wall" className={panel}>
      <h2 className="display text-3xl">우리들의 연말 한마디</h2>
      <p className="mt-2 text-sm text-ink-dim">별명과 글은 모두에게 보여요. 연락처는 적지 마세요. 다시 쓰면 전에 쓴 한마디가 바뀝니다.</p>
      <form className="my-6 grid gap-3 md:grid-cols-[180px_1fr_auto]" onSubmit={e => {
        e.preventDefault();
        void send({action:"message",nickname,body:message,gameId:includeGame && mine ? mine.id : null});
      }}>
        <input className={input} required aria-label="별명" minLength={2} maxLength={20} placeholder="별명 (2~20자)" value={nickname} onChange={e => setNickname(e.target.value)}/>
        <input className={input} required maxLength={80} aria-label="공개 한마디" placeholder="올해 가장 기억에 남는 순간은? (80자)" value={message} onChange={e => setMessage(e.target.value)}/>
        <button className="rounded-xl bg-accent px-6 py-3 font-bold text-white disabled:opacity-50" disabled={disabled}>한마디 남기기</button>
        {mine && <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" checked={includeGame} onChange={e=>setIncludeGame(e.target.checked)}/>{section.short} 부문에서 고른 게임도 공개하기 ({mine.name})</label>}
      </form>
      <p role="status" className="my-3 text-sm font-bold text-accent">{feedback.area === "wall" && feedback.text}</p>
      {board && !offline && !board.messages.length && <p className="py-5 text-center text-ink-dim">아직 한마디가 없어요. 올해의 추억을 들려주세요.</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {board?.messages.map((m,i) => <li key={m.id} className="rounded-2xl p-5" style={{background:["#ffefad","#daf4e8","#e8e2ff","#ffe1cb"][i%4]}}>
          <b>{m.nickname}</b><p className="mt-2 leading-6">{m.body}</p>
          {m.gameId && <p className="mt-4 text-sm font-bold">♡ {all.find(c => c.id === m.gameId)?.name ?? "이전 후보"}</p>}
          {board.admin && <button className="mt-2 text-sm underline" disabled={disabled} onClick={()=>send({action:"hide",id:m.id})}>글 숨기기</button>}
        </li>)}
      </ul>
    </section>
  </div>;
}
