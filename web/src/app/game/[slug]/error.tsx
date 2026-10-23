"use client";
import Link from "next/link";

export default function GameError({ reset }: { reset: () => void }) {
  return <section className="mx-auto max-w-md px-4 py-16 text-center"><h1 className="text-xl font-bold">게임 정보를 불러오지 못했어요</h1><p className="mt-3 text-sm leading-6 text-ink-dim">잠시 후 다시 시도해 주세요. 저장된 소장 목록은 유지됩니다.</p><button onClick={reset} className="mt-5 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-bg">다시 시도</button><Link href="/" className="mt-4 block rounded text-sm text-ink-dim">소장 목록으로</Link></section>;
}
