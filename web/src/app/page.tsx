import Link from "next/link";
import { ArrowUpRight, CalendarDays, LibraryBig, PackageOpen, Search, MessagesSquare } from "lucide-react";
import { SOCIAL } from "@/lib/site";
import { Awards } from "@/components/Awards";
import { awardCandidates } from "@/lib/award-candidates";
import { Magazine } from "@/components/Magazine";
import GamesPage from "./games/page";

export default function Home() {
  if (!SOCIAL) return <GamesPage />;
  return (
    <div className="wrap">
      <Awards candidates={awardCandidates} home />
      <Magazine />
      <section className="home-actions" aria-label="모임 활동">
        <Link href="/mystery"><Search />머미 서재 · 리뷰<ArrowUpRight/></Link>
        <Link href="/games"><LibraryBig />게임 찾기<ArrowUpRight/></Link>
        <Link href="/rentals"><PackageOpen />대여 예약<ArrowUpRight/></Link>
        <Link href="/azit"><CalendarDays />참깨하우스 예약<ArrowUpRight/></Link>
        <Link href="/awards#wall"><MessagesSquare />연말 한마디<ArrowUpRight/></Link>
      </section>
    </div>
  );
}
