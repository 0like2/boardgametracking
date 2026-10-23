import { notFound } from "next/navigation";

import { SOCIAL } from "@/lib/site";
import type { Metadata } from "next";

import { CollectionView } from "@/components/CollectionView";
import { loadCatalog } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "내 카드 · 보드게임 컬렉션",
  description: "플레이한 게임의 카드를 모아보세요.",
};

export default async function CollectionPage() {
  if (!SOCIAL) notFound();

  const { games, error } = await loadCatalog();
  return <>{error && <p role="alert" className="mx-auto mt-4 max-w-6xl rounded-xl bg-weight/10 px-4 py-3 text-sm text-weight">{error} 현재 기본 목록만 표시하고 있습니다.</p>}<CollectionView games={games} /></>;
}
