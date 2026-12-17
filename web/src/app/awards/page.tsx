import { notFound } from "next/navigation";
import { Awards } from "@/components/Awards";
import { awardCandidates } from "@/lib/award-candidates";
import { SOCIAL } from "@/lib/site";

export const metadata = { title: "2026 서야모 어워즈 · 세 부문 투표" };

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  if (!SOCIAL) notFound();
  const { category } = await searchParams;
  const initial = category === "mystery" || category === "wish" ? category : "game";
  return <Awards key={initial} initial={initial} candidates={awardCandidates} />;
}
