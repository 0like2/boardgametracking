"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { ChevronDown, Menu } from "lucide-react";
import { AuthButton } from "./AuthButton";
import { SITE_TITLE, SOCIAL } from "@/lib/site";

const links = [["/", "홈"], ["/games", "게임 찾기"], ["/mystery", "머미 서재"], ["/magazine", "매거진"], ["/rentals", "게임 대여"], ["/azit", "참깨하우스"], ["/awards", "올해의 게임"]];
const more = [["/requests", "신청 현황"], ["/collection", "내 카드"], ["/ranking", "랭킹"], ["/meetup", "모임 요청"]];

export function Navigation() {
  const path = usePathname();
  const dropdown = useRef<HTMLDetailsElement>(null);
  function items(list: string[][]) {
    return list.map(([href, title]) => (
      <Link key={href} href={href} aria-current={path === href || (href === "/games" && path.startsWith("/game/")) ? "page" : undefined}
        onClick={() => { if (dropdown.current) dropdown.current.open = false; }}>{title}</Link>
    ));
  }

  return (
    <header className="club-head">
      <div className="wrap flex items-center gap-4">
        <Link href="/" className="brand display" aria-label={SOCIAL ? "서야모 홈" : SITE_TITLE}>
          <Image src="/club/dice.svg" width={38} height={38} alt="" />{SOCIAL ? "서야모" : SITE_TITLE}
        </Link>
        {SOCIAL && <>
          <nav aria-label="주 메뉴" className="desktop-nav">{items(links)}</nav>
          <div className="ml-auto flex items-center gap-4">
            <details className="club-more" ref={dropdown}
              onKeyDown={e => { if (e.key === "Escape") { e.currentTarget.open = false; e.currentTarget.querySelector("summary")?.focus(); } }}
              onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
              <summary aria-label="전체 메뉴"><span className="hidden items-center gap-1 lg:flex">더보기 <ChevronDown size={15}/></span><Menu className="lg:hidden" /></summary>
              <nav aria-label="더보기"><div className="grid lg:hidden">{items(links)}</div>{items(more)}</nav>
            </details>
            <AuthButton next={path} />
          </div>
        </>}
      </div>
    </header>
  );
}
