import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { AuthButton } from "@/components/AuthButton";
import { CatalogImport } from "@/components/CatalogImport";
import { isAzitAdmin } from "@/lib/azit-admin";
import { loadCatalog } from "@/lib/catalog-store";
import { allKnownGames } from "@/lib/games";
import { SOCIAL } from "@/lib/site";

export const metadata: Metadata = { title: "목록 가져오기 · 보드게임 컬렉션" };
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  if (!SOCIAL) notFound();
  if (!(await isAzitAdmin())) return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 rounded text-sm text-ink-dim"><ArrowLeft size={16} /> 소장 목록</Link>
      <section className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-line bg-panel px-6 py-12 text-center">
        <Lock size={28} className="text-accent" /><h1 className="text-xl font-black">컬렉션 관리 전용 화면입니다</h1>
        <p className="text-sm leading-6 text-ink-dim">운영 계정으로 로그인하면 보드라이프에서 복사한 목록을 확인하고 소장 게임을 추가할 수 있어요.</p>
        <AuthButton next="/collection/import" />
      </section>
    </div>
  );
  const catalog = await loadCatalog();
  return <CatalogImport existingIds={catalog.games.map((game) => game.id)} knownNames={Object.fromEntries([...allKnownGames, ...catalog.games].map((game) => [game.id, game.nameKr]))} storageError={catalog.error} />;
}
