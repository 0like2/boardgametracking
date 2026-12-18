import { notFound } from "next/navigation";
import { Awards } from "@/components/Awards";
import { awardCandidates } from "@/lib/award-candidates";
import { SOCIAL } from "@/lib/site";

export const metadata = { title: "2026 서야모 어워즈 · 세 부문 투표" };

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  if (!SOCIAL) notFound();
  const { category, q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 160) : "";
  const initial = category === "mystery" || category === "wish" ? category : "game";
  return <Awards key={initial + query} initial={initial} initialQuery={query} candidates={awardCandidates} />;
}
