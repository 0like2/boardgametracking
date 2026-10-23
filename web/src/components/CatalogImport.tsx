"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ClipboardPaste, ExternalLink, FileUp, Loader2, Plus, X } from "lucide-react";
import type { ImportCandidate } from "@/lib/catalog-import";
import { boardlifeId, candidatesFromText, mergeCandidates } from "@/lib/catalog-paste";

type Row = ImportCandidate & { selected: boolean };
const inputClass = "w-full min-w-0 rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink placeholder:text-ink-dim";
const MAX_BYTES = 2 * 1024 * 1024;

export function CatalogImport({ existingIds, knownNames, storageError }: {
  existingIds: string[];
  knownNames: Record<string, string>;
  storageError: string | null;
}) {
  const router = useRouter();
  const [source, setSource] = useState("");
  const [html, setHtml] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ added: number; duplicates: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const existing = new Set([...existingIds, ...savedIds]);
  const selected = rows.filter((row) => row.selected && !existing.has(row.id));
  const duplicates = rows.filter((row) => existing.has(row.id)).length;

  function preview(text: string, markup = "") {
    setError(null);
    setResult(null);
    try {
      if (new TextEncoder().encode(text + markup).length > MAX_BYTES) throw new Error("목록은 2MB 이하로 나누어 가져와 주세요.");
      let found: ImportCandidate[];
      if (markup || /^\s*<!?\w/.test(text)) {
        // An inert template keeps imported scripts, images, and iframes from running or loading.
        const template = document.createElement("template");
        template.innerHTML = markup || text;
        found = mergeCandidates(Array.from(template.content.querySelectorAll("a[href]")).flatMap((anchor) => {
          const id = boardlifeId(anchor.getAttribute("href") ?? "");
          const label = anchor.textContent?.trim() || anchor.querySelector("img")?.getAttribute("alt") || "";
          return id ? [{ id, nameKr: label.replace(/\s+/g, " ").trim() }] : [];
        }));
      } else {
        found = candidatesFromText(text);
      }
      if (!found.length) throw new Error("보드라이프 게임 링크를 찾지 못했어요. 게임 링크 또는 링크가 포함된 목록을 복사해 주세요.");
      const combined = mergeCandidates(rows, found).map((game): Row => ({
        id: game.id,
        nameKr: knownNames[game.id] || game.nameKr,
        selected: !existing.has(game.id) && (rows.find((row) => row.id === game.id)?.selected ?? true),
      }));
      if (combined.length > 200) throw new Error("한 번에 200종까지 확인할 수 있어요. 목록을 나누어 가져와 주세요.");
      setRows(combined);
      setSource("");
      setHtml("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "목록 형식을 확인해주세요.");
    }
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) { setError("2MB 이하의 목록 파일을 선택해주세요."); return; }
    if (!/\.(html?|txt|json)$/i.test(file.name)) { setError("HTML, TXT 또는 JSON 파일을 선택해주세요."); return; }
    try { preview(await file.text()); }
    catch { setError("파일을 읽지 못했어요. 다시 선택해주세요."); }
  }

  async function save() {
    if (busy || storageError) return;
    setError(null);
    setResult(null);
    if (!selected.length) { setError("추가할 게임을 선택해주세요."); return; }
    if (selected.some((row) => !row.nameKr.trim() || row.nameKr.trim().length > 200)) {
      setError("선택한 게임의 이름을 1~200자로 입력해주세요."); return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/catalog/import", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ games: selected.map(({ id, nameKr }) => ({ id, nameKr })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "게임을 저장하지 못했어요. 입력한 목록은 유지됩니다.");
      if (!Number.isInteger(data.added) || !Number.isInteger(data.duplicates) || data.added < 0 || data.duplicates < 0 || data.added + data.duplicates !== selected.length) throw new Error("저장 결과를 확인하지 못했어요. 다시 시도해 주세요.");
      setSavedIds((previous) => [...previous, ...selected.map((row) => row.id)]);
      setResult({ added: data.added, duplicates: data.duplicates });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "연결이 끊겼어요. 목록을 유지했으니 다시 저장해주세요.");
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 rounded-lg text-sm text-ink-dim hover:text-ink"><ArrowLeft size={16} /> 소장 목록</Link>
      <div className="mb-6">
        <p className="text-xs font-bold text-accent">컬렉션 관리</p>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">보드라이프 목록 가져오기</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-dim">보유한 게임 목록을 복사해 붙여넣고, 추가할 게임만 골라주세요. 이미 등록된 게임과 플레이 기록은 그대로 유지됩니다.</p>
      </div>
      <ol aria-label="가져오기 순서" className="mb-6 grid grid-cols-3 gap-2 text-center text-xs sm:text-sm">
        {["목록 붙여넣기", "게임 확인", "선택 저장"].map((label, index) => <li key={label} className={`rounded-xl border px-2 py-3 ${index === (result ? 2 : rows.length ? 1 : 0) ? "border-accent/40 bg-accent/10 font-bold text-accent" : "border-line text-ink-dim"}`}><span className="mr-1">{index + 1}.</span>{label}</li>)}
      </ol>
      <div className="grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section aria-labelledby="import-source-title" className="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-6">
          <h2 id="import-source-title" className="flex items-center gap-2 font-bold"><ClipboardPaste size={18} className="text-accent" /> 가져올 목록</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-ink-dim">
            <li>보드라이프에서 <strong className="text-ink">보유한 게임</strong> 목록을 열어주세요.</li>
            <li>화면의 목록을 선택해 복사한 뒤 아래에 붙여넣으세요. 게임 링크를 한 줄씩 넣어도 돼요.</li>
            <li>목록이 여러 페이지라면 페이지별로 가져와 주세요.</li>
          </ol>
          <a href="https://boardlife.co.kr/collection" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg py-1 text-sm text-accent">보드라이프 열기 <ExternalLink size={14} /></a>
          <label htmlFor="catalog-source" className="mt-5 block text-sm font-medium">게임 링크 또는 복사한 목록</label>
          <textarea id="catalog-source" rows={7} disabled={busy} value={source} onChange={(event) => { setSource(event.target.value); setHtml(""); }} onPaste={(event) => {
            event.preventDefault();
            setSource(event.clipboardData.getData("text/plain"));
            setHtml(event.clipboardData.getData("text/html"));
          }} placeholder={'게임 이름 https://boardlife.co.kr/game/12345\nhttps://boardlife.co.kr/collection?game=67890'} className={`${inputClass} mt-2 resize-y leading-6`} />
          <button type="button" disabled={busy || (!source.trim() && !html)} onClick={() => preview(source, html)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-bg disabled:opacity-40"><Plus size={16} /> 목록 확인{rows.length ? " · 이어서 추가" : ""}</button>
          <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-4 py-3 text-sm text-ink-dim focus-within:outline-2 focus-within:outline-accent"><FileUp size={16} /> 저장한 목록 파일 선택<input type="file" aria-label="목록 파일 선택" accept=".html,.htm,.txt,.json" className="sr-only" disabled={busy} onChange={(event) => { void readFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
          <p className="mt-3 text-xs leading-5 text-ink-dim">HTML · TXT · JSON, 최대 2MB / 200종. 복사한 범위만 확인하며 보드라이프 계정에 로그인하거나 목록을 자동 삭제하지 않습니다.</p>
        </section>
        <section aria-labelledby="import-review-title" className="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2"><h2 id="import-review-title" className="font-bold">추가할 게임 확인</h2>{rows.length > 0 && <button type="button" disabled={busy} onClick={() => { setRows([]); setResult(null); setError(null); }} className="inline-flex items-center gap-1 rounded-lg p-2 text-xs text-ink-dim hover:text-ink"><X size={13} /> 비우기</button>}</div>
          {rows.length === 0 ? <div className="py-16 text-center"><ClipboardPaste size={28} className="mx-auto text-ink-faint" /><p className="mt-3 text-sm text-ink-dim">붙여넣은 게임이 여기에 표시돼요.</p><p className="mt-2 text-xs text-ink-dim">중복 게임은 자동으로 제외합니다.</p></div> : <>
            <p className="mt-3 text-sm text-ink-dim" aria-live="polite">확인한 게임 {rows.length}종 · 기존 등록 {duplicates}종 · <strong className="text-accent">선택 {selected.length}종</strong></p>
            <div className="my-3 flex gap-3 text-xs"><button type="button" disabled={busy} className="rounded py-1 text-accent" onClick={() => setRows((prev) => prev.map((row) => ({ ...row, selected: !existing.has(row.id) })))}>새 게임 모두 선택</button><button type="button" disabled={busy} className="rounded py-1 text-ink-dim" onClick={() => setRows((prev) => prev.map((row) => ({ ...row, selected: false })))}>선택 해제</button></div>
            <ul className="max-h-[32rem] space-y-2 overflow-y-auto pr-1">
              {rows.map((row) => {
                const duplicate = existing.has(row.id);
                return <li key={row.id} className={`rounded-xl border p-3 ${duplicate ? "border-line bg-bg/50" : "border-line bg-bg"}`}>
                  <div className="flex items-start gap-3"><input type="checkbox" aria-label={`${row.nameKr || row.id} 추가 선택`} disabled={busy || duplicate} checked={row.selected && !duplicate} onChange={(event) => setRows((prev) => prev.map((item) => item.id === row.id ? { ...item, selected: event.target.checked } : item))} className="mt-3 size-4 shrink-0 accent-accent" />
                    <div className="min-w-0 flex-1"><label htmlFor={`game-name-${row.id}`} className="sr-only">게임 {row.id} 이름</label><input id={`game-name-${row.id}`} value={row.nameKr} maxLength={200} disabled={busy || duplicate} onChange={(event) => setRows((prev) => prev.map((item) => item.id === row.id ? { ...item, nameKr: event.target.value } : item))} placeholder="게임 이름을 입력해주세요" className={`${inputClass} disabled:border-transparent disabled:bg-transparent disabled:px-0`} /><div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-dim"><a className="rounded hover:text-accent" href={`https://boardlife.co.kr/game/${row.id}`} target="_blank" rel="noopener noreferrer">보드라이프 #{row.id} ↗</a><span>{duplicate ? "이미 등록됨" : knownNames[row.id] ? "상세 정보 있음" : "이름·링크로 추가"}</span></div></div>
                  </div>
                </li>;
              })}
            </ul>
            <p className="mt-4 text-xs leading-5 text-ink-dim">처음 가져오는 게임은 이름과 보드라이프 링크를 저장합니다. 확인되지 않은 인원·난이도·표지는 미등록으로 표시해요. 위시리스트나 이미 방출한 게임은 선택에서 빼주세요.</p>
          </>}
          {storageError && <p role="alert" className="mt-4 rounded-xl border border-weight/30 bg-weight/10 p-3 text-sm leading-6 text-weight">{storageError} 연결이 복구되면 저장할 수 있어요.<button type="button" onClick={() => router.refresh()} className="ml-2 underline">다시 확인</button></p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-weight/10 p-3 text-sm leading-6 text-weight">{error}</p>}
          {result && <div role="status" className="mt-4 rounded-xl border border-accent/30 bg-accent/10 p-4"><p className="flex items-center gap-2 text-sm font-bold text-accent"><Check size={17} /> {result.added}종 추가 완료</p><p className="mt-2 text-xs leading-5 text-ink-dim">{result.duplicates ? `이미 저장된 ${result.duplicates}종은 건너뛰었어요. ` : ""}소장 목록에 바로 반영됐습니다.</p><Link href="/" className="mt-3 inline-block rounded text-sm font-bold text-accent">소장 목록 보기 →</Link></div>}
          <button type="button" onClick={() => void save()} disabled={busy || selected.length === 0 || Boolean(storageError)} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-bg disabled:opacity-40">{busy ? <><Loader2 size={17} className="animate-spin motion-reduce:animate-none" /> 저장 중…</> : `선택한 ${selected.length}종 소장 목록에 추가`}</button>
        </section>
      </div>
    </div>
  );
}
