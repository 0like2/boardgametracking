import { ArrowUpRight } from "lucide-react";
import { gameSearch } from "@/lib/game-search";

export function BoardlifeLink({ query }: { query: string }) {
  const { href, id } = gameSearch(query);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-ink bg-rating px-3 text-sm font-bold text-ink hover:bg-[#ffe890]">
      {id ? "보드라이프에서 보기" : "보드라이프에서 검색"}
      <ArrowUpRight size={16} aria-hidden/><span className="sr-only">새 창</span>
    </a>
  );
}
