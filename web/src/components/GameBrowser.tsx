"use client";

import Link from "next/link";
import { gameSearch } from "@/lib/game-search";
import { BoardlifeLink } from "./BoardlifeLink";
import { useMemo, useState } from "react";
import { ArrowUpRight, LayoutGrid, LibraryBig, PackageOpen, Search, Settings, SlidersHorizontal, X } from "lucide-react";

import { type Game, type PlayerFit, materialCount, playerFit } from "@/lib/games";
import { SOCIAL } from "@/lib/site";
import { GameCard } from "./GameCard";
import { GameSheet } from "./GameSheet";
import { RentalBrowser } from "./RentalBrowser";
import { ShelfRoom } from "./ShelfRoom";
import { ShelfSpot, useShelf } from "./ShelfLocation";
import { compareLocations, shelfLabel, shelfCode } from "@/lib/shelf-order";

type Sort = "location" | "name" | "added" | "weight" | "weightDesc" | "rating" | "year";

const WEIGHT_BANDS = [
  { key: "light", label: "입문 ~2.0", min: 0, max: 2 },
  { key: "mid", label: "가벼움 2~2.5", min: 2, max: 2.5 },
  { key: "heavy", label: "중급 2.5~3.5", min: 2.5, max: 3.5 },
  { key: "brain", label: "헤비 3.5~", min: 3.5, max: 99 },
] as const;

const TIME_BANDS = [
  { key: "t30", label: "~30분", min: 0, max: 30 },
  { key: "t60", label: "30~60분", min: 30, max: 60 },
  { key: "t120", label: "60~120분", min: 60, max: 120 },
  { key: "tlong", label: "120분~", min: 120, max: 99999 },
] as const;

const PLAYER_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8];

/** How strict the player-count filter is. */
type FitLevel = "ok" | "rec" | "best";

const FIT_LEVELS: { key: FitLevel; label: string; hint: string }[] = [
  { key: "ok", label: "가능", hint: "인원 범위 안에 드는 게임" },
  { key: "rec", label: "추천 이상", hint: "추천 또는 베스트 인원" },
  { key: "best", label: "베스트만", hint: "이 인원이 베스트인 게임" },
];

const FIT_RANK: Record<PlayerFit, number> = { no: 0, ok: 1, rec: 2, best: 3 };

export function GameBrowser({ games, gameTypes, initialQuery = "", initialView = SOCIAL ? "shelf" : "cards", initialGame }: {
  games: Game[]; gameTypes: string[]; initialQuery?: string; initialView?: "shelf" | "cards" | "rentals"; initialGame?: Game;
}) {
  const renting = initialView === "rentals";
  const initialShelf = initialView === "shelf";
  const [query, setQuery] = useState(initialQuery);
  const [players, setPlayers] = useState<number | null>(null);
  const [fitLevel, setFitLevel] = useState<FitLevel>("ok");
  const [weightBands, setWeightBands] = useState<string[]>([]);
  const [timeBands, setTimeBands] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [materialsOnly, setMaterialsOnly] = useState(false);
  const [hideExpansions, setHideExpansions] = useState(false);
  const [sort, setSort] = useState<Sort>(initialShelf ? "location" : "name");
  const [selected, setSelected] = useState<{ game: Game; box: HTMLImageElement | null } | undefined>(initialGame ? { game: initialGame, box: null } : undefined);
  const [showShelf, setShowShelf] = useState(initialShelf);
  const [bookcase, setBookcase] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(!SOCIAL);
  const shelf = useShelf();
  const { locations } = shelf;
  const shelves = Array.from(new Set([...locations.values()].map(l => l.bookcase))).sort((a,b) => a.localeCompare(b, "ko", { numeric: true }));
  const activeShelf = bookcase === "unassigned-only" || shelves.includes(bookcase) ? bookcase : "";

  function selectRental(game?: Game) {
    setSelected(game ? { game, box: null } : undefined);
    const url = new URL("/rentals", window.location.origin);
    if (query.trim()) url.searchParams.set("q", query.trim());
    if (game) url.searchParams.set("game", game.slug);
    window.history.replaceState(null, "", url);
  }

  function changeView(next: boolean) {
    setShowShelf(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next ? "shelf" : "cards");
    if (query.trim()) url.searchParams.set("q", query.trim());
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  const filtered = useMemo(() => {
    const search = gameSearch(query);

    const result = games.filter((g) => {
      const location = locations.get(g.id);
      if (activeShelf === "unassigned-only" ? !!location : activeShelf && activeShelf !== location?.bookcase) return false;
      if (!search.matches(g.nameKr, g.nameEn, g.boardlifeUrl,
        location ? [...g.designers, shelfCode(location), shelfLabel(location)] : g.designers)) return false;
      if (players != null && FIT_RANK[playerFit(g, players)] < FIT_RANK[fitLevel]) {
        return false;
      }
      if (weightBands.length > 0) {
        if (g.weight == null) return false;
        const hit = WEIGHT_BANDS.some(
          (b) => weightBands.includes(b.key) && g.weight! >= b.min && g.weight! < b.max,
        );
        if (!hit) return false;
      }
      if (timeBands.length > 0) {
        const t = g.maxTime ?? g.minTime;
        if (t == null) return false;
        const hit = TIME_BANDS.some(
          (b) => timeBands.includes(b.key) && t > b.min && t <= b.max,
        );
        if (!hit) return false;
      }
      if (types.length > 0 && !types.includes(g.gameType)) return false;
      if (materialsOnly && materialCount(g) === 0) return false;
      if (hideExpansions && g.baseGame) return false;
      return true;
    });

    const byName = (a: Game, b: Game) => a.nameKr.localeCompare(b.nameKr, "ko");
    result.sort((a, b) => {
      if (sort === "location") {
        const difference = compareLocations(locations.get(a.id), locations.get(b.id));
        if (difference) return difference;
      }
      // With a player count chosen, the best fits float to the top regardless
      // of the secondary sort — that is the question the filter is answering.
      if (players != null) {
        const diff = FIT_RANK[playerFit(b, players)] - FIT_RANK[playerFit(a, players)];
        if (diff !== 0) return diff;
      }
      switch (sort) {
        case "weight":
          return (a.weight ?? 99) - (b.weight ?? 99) || byName(a, b);
        case "weightDesc":
          return (b.weight ?? -1) - (a.weight ?? -1) || byName(a, b);
        case "rating":
          return (b.rating ?? -1) - (a.rating ?? -1) || byName(a, b);
        case "added":
          return parseInt(b.batch, 10) - parseInt(a.batch, 10) || byName(a, b);
        case "year":
          return (b.year ?? 0) - (a.year ?? 0) || byName(a, b);
        default:
          return byName(a, b);
      }
    });
    return result;
  }, [
    games,
    locations,
    activeShelf,
    query,
    players,
    fitLevel,
    weightBands,
    timeBands,
    types,
    materialsOnly,
    hideExpansions,
    sort,
  ]);

  const filterCount =
    (activeShelf ? 1 : 0) +
    (players != null ? 1 : 0) +
    weightBands.length +
    timeBands.length +
    types.length +
    (materialsOnly ? 1 : 0) +
    (hideExpansions ? 1 : 0);

  function reset(keepQuery = false) {
    if (!keepQuery) setQuery("");
    setBookcase("");
    setPlayers(null);
    setFitLevel("ok");
    setWeightBands([]);
    setTimeBands([]);
    setTypes([]);
    setMaterialsOnly(false);
    setHideExpansions(false);
  }

  const toolbar = (
    <>
      <div className="shelf-tools mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
      <div className="relative min-w-0 flex-1">
        <Search
          size={18}
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="게임 이름, 초성, 디자이너 또는 보드라이프 주소 검색" placeholder={showShelf ? "게임명, 초성, 책장 번호 검색" : "게임명, 초성, 보드라이프 주소"}
          className="w-full rounded-2xl border-2 border-ink bg-panel py-3.5 pr-4 pl-11 text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
        />
      </div>

      <button className="shelf-filter" type="button" aria-expanded={filtersOpen} aria-controls="game-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
        <SlidersHorizontal size={17}/> 필터{filterCount ? " " + filterCount : ""}
      </button>
      {SOCIAL && !renting && <div className="shelf-switch" role="group" aria-label="게임 보기 방식">
        <button type="button" aria-pressed={showShelf} onClick={() => changeView(true)}><LibraryBig size={17}/>책장</button>
        <button type="button" aria-pressed={!showShelf} onClick={() => changeView(false)}><LayoutGrid size={16}/>카드</button>
      </div>}
      </div>

      <div hidden={(showShelf || renting) && !query.trim()} className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm text-ink-dim" role="status">
          {query.trim() ? `소장 목록 검색 결과 ${filtered.length}종` : SOCIAL ? "게임 상자를 눌러 위치와 대여 일정을 확인하세요." : "보드라이프 게임 번호로도 찾을 수 있어요."}
        </p>
        <BoardlifeLink query={query}/>
      </div>

      <div id="game-filters" hidden={!filtersOpen} className="mt-4 rounded-2xl border border-line bg-panel-2 px-3 pt-3 pb-1">
      {/* --- player count --- */}
      <FilterRow label="인원">
        {PLAYER_CHOICES.map((n) => (
          <Chip
            key={n}
            active={players === n}
            onClick={() => setPlayers(players === n ? null : n)}
          >
            {n}인
          </Chip>
        ))}
      </FilterRow>

      {players != null && (
        <FilterRow label="">
          {FIT_LEVELS.map((f) => (
            <Chip
              key={f.key}
              active={fitLevel === f.key}
              onClick={() => setFitLevel(f.key)}
              accent={fitLevel === f.key && f.key !== "ok"}
              title={f.hint}
            >
              {f.key === "best" ? "★ " : ""}
              {f.label}
            </Chip>
          ))}
        </FilterRow>
      )}

      <FilterRow label="난이도">
        {WEIGHT_BANDS.map((b) => (
          <Chip
            key={b.key}
            active={weightBands.includes(b.key)}
            onClick={() => setWeightBands(toggle(weightBands, b.key))}
          >
            {b.label}
          </Chip>
        ))}
      </FilterRow>

      <FilterRow label="시간">
        {TIME_BANDS.map((b) => (
          <Chip
            key={b.key}
            active={timeBands.includes(b.key)}
            onClick={() => setTimeBands(toggle(timeBands, b.key))}
          >
            {b.label}
          </Chip>
        ))}
      </FilterRow>

      <FilterRow label="분류">
        {gameTypes.map((t) => (
          <Chip key={t} active={types.includes(t)} onClick={() => setTypes(toggle(types, t))}>
            {t}
          </Chip>
        ))}
        <Chip active={materialsOnly} onClick={() => setMaterialsOnly(!materialsOnly)}>
          📄 자료 있는 것만
        </Chip>
        <Chip active={hideExpansions} onClick={() => setHideExpansions(!hideExpansions)}>
          확장 제외
        </Chip>
      </FilterRow>

      </div>
      {/* --- result bar --- */}
      <div hidden={showShelf && !filtersOpen && !filterCount} className="mt-3 mb-3 flex flex-wrap items-center gap-2">
        {SOCIAL && (locations.size > 0 || shelf.admin) && (
          <select aria-label="책장 선택" className="max-w-44 rounded-xl border border-ink bg-panel px-2 py-2 text-sm font-bold"
            value={activeShelf} onChange={e => setBookcase(e.target.value)}>
            <option value="">전체 책장</option>
            {shelves.map(s => <option key={s} value={s}>{s.endsWith("책장") ? s : s + " 책장"}</option>)}
            <option value="unassigned-only">위치 미확인 · {games.length - locations.size}종</option>
          </select>
        )}
        <p className="text-sm text-ink-dim">
          <strong className="text-ink tnum">{filtered.length}</strong>종
          {players != null && (
            <span className="text-ink-faint">
              {" "}
              · {players}인 {FIT_LEVELS.find((f) => f.key === fitLevel)!.label}
            </span>
          )}
        </p>

        {filterCount > 0 && (
          <button
            onClick={() => reset(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-panel px-2.5 py-1 text-xs text-ink-dim transition-colors hover:text-ink"
          >
            <X size={12} /> 필터 해제
          </button>
        )}

        <select
          aria-label="게임 정렬" value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          className="ml-auto rounded-lg border border-line bg-panel px-3 py-1.5 text-sm text-ink focus:border-accent focus:outline-none"
        >
          {SOCIAL && <option value="location">책장 위치순</option>}
          <option value="name">이름순</option>
          <option value="weight">난이도 낮은순</option>
          <option value="weightDesc">난이도 높은순</option>
          <option value="rating">평점순</option>
          {SOCIAL && <option value="added">최근 등록월순</option>}
          <option value="year">발매 연도순</option>
        </select>
      </div>

      {!renting && shelf.failed && <p role="alert" className="mb-3 text-sm text-weight">위치를 불러오지 못해 게임만 표시해요. <button className="underline" onClick={shelf.retry}>다시 시도</button></p>}
      {!renting && shelf.admin && !locations.size && <p className="mb-3 text-sm font-bold text-accent">아직 등록한 위치가 없어요. 상자를 꺼내 ‘위치 등록’을 눌러 보세요.</p>}
    </>
  );

  const otherPage = (renting ? "/games" : "/rentals") + (query.trim() ? "?q=" + encodeURIComponent(query.trim()) : "");
  return (
    <div className="wrap pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-7">
        <div>
          <h1 className="display flex items-center gap-3 text-4xl sm:text-5xl">
            {SOCIAL && <span className="shelf-icon">{renting ? <PackageOpen size={27}/> : <LibraryBig size={27}/>}</span>}
            {renting ? "대여 예약" : SOCIAL ? "게임 찾기" : "소장 보드게임"}
          </h1>
          <p className="mt-2 text-sm text-ink-dim">{renting ? "게임 카드를 눌러 대여 일정을 확인하고 원하는 날짜를 신청하세요." :
            `소장 게임 ${games.length}종 · 자료가 있는 게임 ${games.filter(g => materialCount(g) > 0).length}종`}</p>
        </div>
        {SOCIAL && <div className="flex flex-wrap items-center gap-4">
          {renting && <Link href="/rentals/admin" className="inline-flex items-center gap-1 text-sm text-ink-dim"><Settings size={15}/>대여 관리</Link>}
          <Link href={otherPage} prefetch={false} className="inline-flex items-center gap-1 rounded-full border border-ink bg-panel px-4 py-2 text-sm font-bold hover:bg-rating">
            {renting ? "책장에서 찾기" : "대여 예약"} <ArrowUpRight size={16}/>
          </Link>
        </div>}
      </div>
      {showShelf ? (
        <ShelfRoom games={games} matches={filtered} locations={locations} selected={selected?.game.id}
          ready={shelf.admin !== undefined} toolbar={toolbar} clear={() => reset()} filtering={!!query.trim() || filterCount > 0}
          open={(game, box) => setSelected({ game, box })}/>
      ) : <>
        {toolbar}
        {renting && (filtered.length > 0 || !!selected) ? (
          <RentalBrowser games={filtered} selected={selected?.game} onSelect={selectRental}/>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-line bg-panel px-4 py-10 text-center text-ink-dim">
            {filterCount > 0 ? <>
              <p>선택한 필터에 맞는 게임이 없어요.</p>
              <button className="mt-3 font-bold text-accent underline" onClick={() => reset(true)}>필터만 해제하기</button>
            </> : <p>소장 목록에 일치하는 게임이 없어요. 이름을 짧게 입력하거나 보드라이프에서 확인해 보세요.</p>}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                onClick={SOCIAL ? () => setSelected({ game: g, box: null }) : undefined}
                href={SOCIAL ? undefined : `/game/${g.slug}`}
                fit={players != null ? playerFit(g, players) : undefined}
              />
            ))}
          </div>
        )}
      </>}
      {!renting && selected && <GameSheet game={selected.game} query={query} origin={selected.box} onClose={() => setSelected(undefined)}>
        <ShelfSpot gameId={selected.game.id} shelf={shelf}/>
      </GameSheet>}
    </div>
  );
}

function toggle(list: string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-3">
      <span className="w-11 shrink-0 text-xs text-ink-faint">{label}</span>
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-0.5">{children}</div>
    </div>
  );
}

function Chip({
  active,
  accent,
  onClick,
  title,
  children,
}: {
  active: boolean;
  accent?: boolean;
  onClick: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const on = accent
    ? "bg-rating text-black font-medium"
    : "bg-ink text-bg font-medium";
  return (
    <button
      onClick={onClick}
      aria-pressed={active} title={title}
      className={`shrink-0 rounded-full px-3 py-2 text-sm whitespace-nowrap transition-colors ${
        active ? on : "border border-line bg-panel text-ink-dim hover:bg-panel-2 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
