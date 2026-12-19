import { coverSrc, type Game } from "@/lib/games";
import { frame, rooms, spines, type Spine } from "@/lib/shelf-art";

const ink = "#282638";
const colors = ["#8ca796", "#d18664", "#aa8e72", "#273544", "#f8c675", "#f3eada", "#817095", "#cfd8d4"];

// Short spine text only. The button and detail sheet keep the full title.
const shortLabels: Record<string, string> = {
  "아르낙의 잊혀진 유적: 모험의 궤": "아르낙",
  "비뉴스 딜럭스 에디션": "비뉴스",
  "좀비사이드: 흑사병": "흑사병",
  "좀비사이드: 흑사병 – 좀비 보스들 어보미네이션 팩": "좀비 보스들",
  "어쌔신 크리드 올로그 주사위 게임": "올로그",
  "몬스터를 먹자! 던전밥 보드게임": "몬스터를 먹자!",
  "레지스탕스: 아발론": "아발론",
  "괴조는 깊은 탄식의 끝에": "괴조",
  "문 콜로니 블러드배스": "문 콜로니",
  "크베들린부르크의 돌팔이 약장수": "돌팔이 약장수",
};

function label(game: Game) {
  const name = game.nameKr || game.nameEn;
  const short = shortLabels[name] || (game.baseGame ? name.split(": ").at(-1)! : name.split(":")[0]).trim();
  return short.length > 9 ? short.slice(0, 8) + "…" : short;
}

function Box({ spec, game, active }: { spec: Spine; game?: Game; active: boolean }) {
  const [x, y, width, height, tone] = spec;
  const title = game ? label(game) : "";
  const vertical = height > width * 1.3;
  const long = vertical ? height : width;
  const short = vertical ? width : height;
  const light = parseInt(tone.slice(0, 2), 16) + parseInt(tone.slice(2, 4), 16) > 323;
  const full = width / height > .8 && width / height < 1.24 && game;
  const size = Math.min(25, short * .57, long * .72 / Math.max(title.length, 1));
  return <g transform={`translate(${x} ${y})`} opacity={active ? 1 : .42}>
    <svg width={width} height={height} overflow="hidden">
      <rect width={width} height={height} rx="3" fill={`#${tone}`}/>
      {game && <image href={coverSrc(game)} width={width} height={height} preserveAspectRatio={full ? "xMidYMid meet" : "xMidYMid slice"} opacity={full ? 1 : .7}/>}
      {!game && <g opacity=".5"><path d={`M0 ${height * .77} L${width} ${height * .46} V${height} H0Z`} fill="#fff" opacity=".22"/><path d={`M0 6 H${width} M0 ${height - 8} H${width}`} stroke="#fee5aa" strokeWidth="2"/></g>}
      {!full && title && <g transform={vertical ? `translate(${width} 0) rotate(90)` : ""}>
        <rect x={long * .08} y={short * .12} rx="2" width={long * .84} height={short * .76} opacity=".85" fill={`#${tone}`}/>
        <text x={long / 2} y={short / 2 + size * .34} textAnchor="middle" fontSize={size} fontWeight="900" fill={light ? ink : "#fff6de"}>{title}</text>
      </g>}
      <rect width={width} height={height} rx="2" fill="url(#glaze)" stroke="#221d20" strokeWidth="1.7"/>
      <path d={`M2 3 H${width - 2}`} stroke="white" strokeOpacity=".42" strokeWidth="1.5"/>
    </svg>
  </g>;
}

function Fixtures() {
  return <>
    <defs>
      <linearGradient id="paint" x1="0" x2=".83" y1="0" y2=".88"><stop stopColor="#fff9e9"/><stop offset="1" stopColor="#eaddcd"/></linearGradient>
      <linearGradient id="wood" x1="0" x2=".04" y1="0" y2="1"><stop stopColor="#ca955c"/><stop offset=".45" stopColor="#945b39"/><stop offset="1" stopColor="#643f31"/></linearGradient>
      <linearGradient id="iron"><stop stopColor="#242431"/><stop offset=".18" stopColor="#474750"/><stop offset=".82" stopColor="#32333f"/><stop offset="1" stopColor="#1d202a"/></linearGradient>
      <linearGradient id="glaze"><stop stopColor="#000" stopOpacity=".29"/><stop offset=".075" stopColor="white" stopOpacity=".13"/><stop offset=".27" stopColor="white" stopOpacity="0"/><stop offset=".87" stopColor="#000" stopOpacity=".02"/><stop offset="1" stopColor="#000" stopOpacity=".35"/></linearGradient>
      <pattern id="bolts" width="13" height="29" patternUnits="userSpaceOnUse"><path d="M4 8 a3.6 3.6 0 1 1 5 0 L8.5 15 H4.5Z" fill="#141622"/></pattern>
      <pattern id="blinds" width="85" height="71" patternUnits="userSpaceOnUse"><rect width="85" height="70" fill="#fffcf0"/><path d="M0 36H85 V66 H0Z" fill="#ded5be"/></pattern>
      <pattern id="floor" width="299" height="44" patternUnits="userSpaceOnUse"><rect width="299" height="44" fill="#e9ca9f"/><path d="M0 1H299M0 43H299" stroke="#b48667" opacity=".5"/><path d="M0 6Q70 14 200 9T299 7M55 28Q120 22 212 32" fill="none" stroke="#cb9b6e"/></pattern>
    </defs>
    <rect x="85" y="-30" width="1200" height="1470" fill="url(#paint)"/>
    <path d="M85 0H218L870 1300H467Z" fill="#fff" opacity=".27"/>
    <path d="M85 1287H1285V1324H85Z" fill="#e5cead" stroke="#be9f81" strokeWidth="3"/>
    <rect x="85" y="1325" width="1200" height="118" fill="url(#floor)"/>
    <path d="M85 -30H185V1324H85Z M1198 -30H1290V1324H1198Z" fill="url(#blinds)" opacity=".74"/>
    <path d="M186 -30V1325 M1198 -30V1325" stroke="#c6b897" strokeWidth="6"/>
    <g fill="#553d2a" opacity=".2"><ellipse cx="381" cy="1399" rx="188" ry="19"/><ellipse cx="645" cy="1329" rx="153" ry="12"/><ellipse cx="1008" cy="1341" rx="142" ry="13"/></g>
    <path d="M245 266H547V1394H245Z M541 659H792V1320H541Z" fill="#33261d" opacity=".12"/>
    <g stroke={ink} strokeWidth="3">
      <rect x="221" y="259" width="302" height="1143" rx="5" fill="#343037"/>
      {[258,600,825,1045,1238].map((y,i)=><g key={y}><rect x="223" y={y} width="297" height={i === 0 ? 38 : 26} rx="3" fill="#3d404a"/><path d={`M227 ${y + 3}H520`} stroke="#666775"/></g>)}
      {[222,503].map(x=><g key={x}><rect x={x} y="241" width="20" height="1167" rx="3" fill="url(#iron)"/><rect x={x + 4} y="245" width="13" height="1150" fill="url(#bolts)" stroke="none"/></g>)}
      <rect x="519" y="643" width="256" height="682" rx="3" fill="#4a3028"/>
      {[645,790,926,1061,1199,1316].map(y=><rect key={y} x="519" y={y} width="256" height="13" fill="url(#wood)"/>)}
      {[520,764].map(x=><rect key={x} x={x} y="644" width="12" height="698" fill="url(#iron)"/>)}
      <rect x="912" y="957" width="194" height="365" fill="#b39577"/>
      {[950,1064,1184,1309].map(y=><rect key={y} x="904" y={y} width="210" height="15" rx="3" fill="#c49062"/>)}
      {[900,1106].map(x=><rect key={x} x={x} y="911" width="11" height="432" rx="2" fill="url(#iron)"/>)}
    </g>
    <g stroke="#352832" strokeWidth="3">
      <path d="M420 352L435 315L452 323L463 309L484 331L497 354Z" fill="#d6a358"/>
      <rect x="247" y="1258" width="252" height="140" rx="7" fill="#d4d8d5"/><rect x="253" y="1269" width="235" height="127" rx="4" fill="#f4f3eb"/>
      <path d="M265 1310v53" strokeWidth="6" strokeLinecap="round"/>
      {[269,318].map((x,j)=><g key={x} transform={`translate(${x} ${j ? 1089 : 1080})`}><path d="M0 140V47Q0 34 11 27V4H31V27Q43 36 43 47V140Z" fill="#faf4e5"/><rect x="9" width="24" height="12" rx="2" fill="#a4afb6"/><rect x="1" y="68" width="41" height="46" rx="3" fill={j ? "#d4daa0" : "#acd8cc"}/></g>)}
      <path d="M364 1222L358 1098L399 1088L437 1225Z" fill="#aa5c39"/>
      <path d="M402 1226V1105H491V1227Z" fill="#ede8e0"/><rect x="426" y="1122" width="43" height="12" rx="5" fill="#6a6967"/><path d="M402 1166H491" stroke="#bcae99"/>
      {Array.from({length:12},(_,i)=><rect key={i} x={918 + i * 14} y={974 + i % 4 * 7} width="13" height={89 - i % 4 * 7} fill={colors[i % 8]} strokeWidth="1.5"/>)}
      {Array.from({length:4},(_,i)=><rect key={i} x={922 + i % 2 * 10} y={1163 - 20 * i} width={120 - i % 2 * 10} height="20" fill={colors[i + 2]}/>)}
      <path d="M920 1306L926 1220H1086L1094 1306Z" fill="#c7ac86"/><path d="M986 1239H1028" strokeWidth="8" strokeLinecap="round"/>
    </g>
  </>;
}

export function ShelfArt({ layout, targets, focus }: { layout: Map<string, (Game | undefined)[]>; targets: Set<string> | null; focus: string }) {
  return <svg className="room-art" viewBox={frame.join(" ")} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fontFamily="Pretendard,Apple SD Gothic Neo,sans-serif">
    <Fixtures/>
    {Object.keys(rooms).map(code=><g key={code}>{spines[code].map((spec,index)=>{
      const game = layout.get(code)?.[index];
      if (!game && code.startsWith("C") && code !== "C0") return null;
      return <Box key={index} spec={spec} game={game} active={!targets || !!game && targets.has(game.id)}/>;
    })}</g>)}
    {Object.entries(rooms).map(([code,[x,y,width,height]])=>{
      const selected = focus === code;
      const left = code[0] === "A";
      const anchor = left ? 191 : code[0] === "B" ? 808 : 1140;
      return <g key={code}><path d={`M${anchor} ${y + height / 2} H${left ? x : x + width}`} stroke={selected ? "#432a13" : "#726353"} strokeWidth={selected ? 5 : 2} strokeDasharray={selected ? "0" : "6 5"}/>{selected && <rect x={x - 4} y={y - 4} width={width + 8} height={height + 8} fill="none" rx="8" stroke="#ffe144" strokeWidth="9"/>}</g>;
    })}
  </svg>;
}
