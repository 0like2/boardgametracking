import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Layers, MapPin, PartyPopper } from "lucide-react";
import { coverSrc, playersText, timeText, type Game } from "@/lib/games";
import { frame, rooms, spines } from "@/lib/shelf-art";
import { arrangeRoom, cabinets, codes, rowLabel, rowTitle } from "@/lib/shelf-room";
import { shelfCode, shelfLabel } from "@/lib/shelf-order";
import type { ShelfLocation } from "@/lib/shelf";
import { ShelfArt } from "./ShelfArt";
import { GameShelf } from "./GameShelf";

type Props = {
  games: Game[];
  matches: Game[];
  locations: Map<string, ShelfLocation>;
  selected?: string;
  open: (game: Game, origin: HTMLImageElement | null) => void;
  clear: () => void;
  filtering: boolean;
  ready: boolean;
  toolbar: ReactNode;
};

function rect(x: number, y: number, width?: number, height?: number) {
  return {
    left: 100 * (x - frame[0]) / frame[2] + "%",
    top: 100 * (y - frame[1]) / frame[3] + "%",
    width: width && 100 * width / frame[2] + "%",
    height: height && 100 * height / frame[3] + "%",
  };
}

function jump(id: string) {
  const element = document.getElementById(id);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "start" });
}

function codeOf(game: Game, locations: Map<string, ShelfLocation>) {
  const location = locations.get(game.id);
  return location ? shelfCode(location) : "";
}

export function ShelfRoom({ games, matches, locations, selected, open, clear, filtering, ready, toolbar }: Props) {
  const panel = useRef<HTMLElement>(null);
  const [spot, setSpot] = useState("A3");
  const [hint, setHint] = useState("");
  const { layout, count } = arrangeRoom(games, locations);
  const byRow = new Map<string, Game[]>();
  for (const g of matches) {
    const code = codeOf(g, locations);
    const key = codes.includes(code) ? code : "";
    const group = byRow.get(key) ?? [];
    group.push(g);
    byRow.set(key, group);
  }
  const targets = filtering ? new Set(matches.map(g => g.id)) : null;
  const hits = codes.filter(c => byRow.has(c));
  const focus = filtering ? (hits.length === 1 ? hits[0] : "") : spot;
  const items = filtering ? matches : byRow.get(spot) ?? [];
  const other = byRow.get("") ?? [];
  const visible = filtering || !ready || !count ? hits : codes;
  const index = codes.indexOf(spot);
  const cases = Object.keys(cabinets).filter(k => visible.some(c => c.startsWith(k)));
  const otherLabel = other.some(g => locations.has(g.id)) ? "기타 위치 · 미확인" : "위치 미확인";
  function choose(code: string) {
    setSpot(code);
    if (filtering) clear();
    setHint("");
    if (window.matchMedia("(max-width:760px)").matches) {
      requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start" }));
    }
  }

  return <>
    <div id="shelf-map" tabIndex={-1} className="wall-home">
      <div className="wall-visual">
        <div className="wall-scene" role="group" aria-label="참깨하우스 실제 책장 배치">
          <ShelfArt layout={layout} targets={targets} focus={focus}/>
          {codes.map(code => {
            const [x,y,w,h] = rooms[code];
            const badgeX = code[0] === "A" ? 158 : code[0] === "B" ? 840 : 1175;
            return <div key={code}>
              <button type="button" className="row-hit" style={rect(x,y,w,h)} tabIndex={-1}
                aria-label={rowLabel(code)+" 보기"} onClick={() => choose(code)}/>
              <button type="button" className="row-badge" style={rect(badgeX, y+h/2)}
                aria-label={code+" "+rowLabel(code)} aria-pressed={filtering ? byRow.has(code) : code===spot}
                onClick={() => choose(code)}>{code === "AF" ? "냉장고" : code}</button>
              {layout.get(code)?.map((game, i) => {
                const spine = spines[code]?.[i];
                if (!game || !spine || (targets && !targets.has(game.id))) return null;
                const [a,b,c,d] = spine;
                const name = game.nameKr+" · "+rowLabel(code);
                return <button type="button" key={game.id} className="wall-game" style={rect(a,b,c,d)}
                  aria-label={game.nameKr+" 꺼내기 · "+code} aria-haspopup="dialog"
                  data-match={!!targets} data-taken={game.id===selected}
                  onPointerEnter={()=>setHint(name)} onPointerLeave={()=>setHint("")}
                  onFocus={()=>setHint(name)} onBlur={()=>setHint("")}
                  onClick={e=>{setSpot(code); setHint(""); open(game,e.currentTarget.querySelector("img"));}}>
                  <Image unoptimized data-spine="" src={coverSrc(game)} width={100} height={100} alt="" draggable={false}/>
                </button>;
              })}
            </div>;
          })}
          <div className="wall-caption"><span>참깨하우스</span><strong>우리 게임방</strong><small>왼쪽부터 A · B · C</small></div>
        </div>
        <div className="wall-tip"><MapPin size={16}/>{hint || "번호를 누르면 한 칸씩, 상자를 누르면 게임 정보가 보여요."}</div>
      </div>
      <div className="wall-side">
        <div className="wall-intro">
          <h2 className="display text-4xl">참깨하우스 <em>책장</em></h2>
          <div className="wall-metrics">
            <span>소장 {games.length}종</span>
            {ready && <span>배치도 {count}종</span>}
            {!!other.length && !!count && <button type="button" onClick={()=>jump("shelf-other")}>{otherLabel} {other.length}종<ChevronRight size={15}/></button>}
          </div>
          {toolbar}
          <div className="wall-controls">
            <button type="button" aria-pressed={focus==="A3"} onClick={()=>choose("A3")}><PartyPopper size={16}/>파티게임</button>
            <button type="button" onClick={()=>jump("floors")}><Layers size={16}/>층별 보기 <ArrowDown size={14}/></button>
          </div>
        </div>
        <section className="wall-panel" aria-label="선반 상세" ref={panel}>
          {filtering ? <div className="row-title"><h2>검색 결과 {matches.length}종</h2>
            <button type="button" onClick={clear}>전체 책장</button></div> : <>
            <div className="row-title"><b>{spot==="AF"?"A":spot}</b><h2>{rowLabel(spot)}</h2>
              <div className="row-turn">{[-1,1].map(step=><button type="button" key={step} aria-label={step===1?"다음 선반":"이전 선반"}
                onClick={()=>choose(codes[(index+step+codes.length)%codes.length])}>
                {step===1?<ChevronRight size={16}/>:<ChevronLeft size={16}/>}</button>)}</div>
            </div>
            <div className="wall-note"><p>{spot==="A3" ? "파티게임 · 냉장고와 수납칸 위" : ready ? items.length+"종" : ""}</p>
              {visible.includes(spot) && <button type="button" className="row-jump" onClick={()=>jump("floor-"+spot)}>이 칸 보기 <ArrowDown size={14}/></button>}</div>
          </>}
          <div className="found-list" key={filtering?"results":spot}>
            {items.map(g => {
              const code = codeOf(g, locations);
              const loc = locations.get(g.id);
              return <div className="found-item" key={g.id}>
                <button type="button" className="found-game" aria-haspopup="dialog" data-taken={selected===g.id}
                  onClick={e=>open(g,e.currentTarget.querySelector("img"))}>
                  <Image width={53} height={56} src={coverSrc(g)} alt=""/>
                  <span><strong>{g.nameKr}</strong><small>{filtering && loc ? shelfLabel(loc) : playersText(g)+" · "+timeText(g)}</small></span>
                  {!filtering && <ChevronRight size={17}/>}
                </button>
                {filtering && codes.includes(code) && <button type="button" className="spot-link" onClick={()=>choose(code)}>{code}<MapPin size={13}/></button>}
              </div>;
            })}
            {!items.length && <p className="wall-empty">{filtering?"조건에 맞는 게임이 없어요.":ready?"이 칸에 표시할 게임이 없어요.":"아래에서 전체 게임을 볼 수 있어요."}</p>}
          </div>
        </section>
        <button type="button" className="wall-return" onClick={()=>jump("shelf-map")}>↑ 책장으로 돌아가기</button>
        <p className="wall-foot">책장 맨 위는 0, 안쪽 첫 선반은 1이에요. 위치는 실제와 조금 다를 수 있어요.</p>
      </div>
    </div>
    <section id="floors" tabIndex={-1} aria-labelledby="floor-title">
      <div className="floor-head">
        <h2 id="floor-title">{cases.length ? "층별로 보기" : "게임 목록"} <small>{cases.length ? matches.length-other.length : matches.length}종</small></h2>
        <nav aria-label="책장 바로 가기">
          {cases.map(k=><button type="button" key={k} onClick={()=>jump("case-"+k)}>{k} 책장 <ArrowDown size={14}/></button>)}
          <button type="button" onClick={()=>jump("shelf-map")}><ArrowUp size={15}/> 배치도</button>
        </nav>
      </div>
      {cases.map(k => {
        const rows = visible.filter(c => c.startsWith(k));
        return <section className="cabinet" id={"case-"+k} tabIndex={-1} key={k}>
          <h3 className="case-title"><b>{k}</b>{cabinets[k]}<small>{rows.reduce((n,c)=>n+(byRow.get(c)?.length??0),0)}종</small></h3>
          {rows.map(code=><div className="rack" key={code} id={"floor-"+code} tabIndex={-1}>
            <div className="rail"><b className="floor-pin">{code==="AF"?"A":code}</b><strong>{rowTitle(code)}</strong>
              <span>{code==="A2"?"파티게임 · 큰 상자":code==="A3"?"파티게임 · 냉장고와 수납칸 위":""}</span>
              <button type="button" onClick={()=>{setSpot(code); if (filtering) clear(); jump("shelf-map");}}>배치도 <ArrowUp size={14}/></button>
            </div>
            {byRow.has(code) ? <GameShelf games={byRow.get(code)!} selected={selected} open={open}/> :
              <p className="empty-rack">이 칸에 표시할 게임이 없어요.</p>}
          </div>)}
        </section>;
      })}
      {!!other.length && <section id="shelf-other" tabIndex={-1}>
        {!!cases.length && <h3 className="case-title">{otherLabel} <small>{other.length}종</small></h3>}
        <GameShelf games={other} locations={locations} selected={selected} open={open}/>
      </section>}
      <div className="floor-end"><button type="button" onClick={()=>jump("shelf-map")}><ArrowUp size={15}/> 배치도</button>
        {filtering && <button type="button" onClick={()=>{clear();jump("shelf-map");}}>전체 게임 보기</button>}
      </div>
    </section>
  </>;
}
