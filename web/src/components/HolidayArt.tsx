"use client";

import { useState } from "react";
import type { Gift } from "@/lib/award-tree";

const places = [
  [431, 127, -4], [367, 210, 8], [495, 210, -8],
  [318, 292, -8], [431, 292, 4], [544, 292, 7],
];

export function HolidayArt({ gifts, mine, resultsHref = "#results" }: { gifts: Gift[]; mine: string | null; resultsHref?: string }) {
  return (
    <svg viewBox="0 0 625 420" className="holiday-art" role="group" aria-label="투표한 게임 상자가 걸리는 크리스마스트리" fill="none" stroke="#1c1a33" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <path id="spark" d="M0-20Q2-2 16 0Q2 2 0 20Q-2 2-16 0Q-2-2 0-20Z" fill="#ffe16a" strokeWidth="2.5"/>
        <path id="snow" d="M0-16V16M-14-8L14 8M-14 8L14-8M-4-12L0-8L4-12M-4 12L0 8L4 12M-12-3L-7-4L-8-9M12 3L7 4L8 9M12-3L7-4L8-9M-12 3L-7 4L-8 9" stroke="#fffaf0" strokeWidth="2.4"/>
        <clipPath id="mascot"><path d="M616 562H714V536H840V563H903V542H992V1010H539V662H584V605H616Z"/></clipPath>
        <g id="pine" stroke="none"><path d="M0-125L-31-66H-20L-47-20H-32L-56 21H56L32-20H47L20-66H31Z"/></g>
        <g id="die" fill="#fffaf0" strokeWidth="4">
          <rect x="-27" y="-24" width="54" height="54" rx="10" fill="#1c1a33"/>
          <rect x="-27" y="-28" width="54" height="53" rx="10"/>
          <g fill="#1c1a33" stroke="none"><circle cx="-13" cy="-14" r="5"/><circle cx="13" cy="11" r="5"/><circle cy="-1" r="5"/></g>
        </g>
      </defs>
      <g fill="#fff9e3" stroke="none">
        {[[45,127],[37,294],[80,219],[156,44],[219,88],[329,112],[460,74],[593,111],[554,213],[607,197],[395,57],[503,186],[116,82],[173,171],[15,215],[208,26],[539,99]].map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r={i%2 ? 2.5 : 4}/>)}
      </g>
      <use href="#snow" transform="translate(74 70) scale(1.25)"/><use href="#snow" transform="translate(576 165) scale(1.1)"/>
      <use href="#snow" transform="translate(345 58) scale(.72)"/>
      <use href="#spark" transform="translate(122 145) rotate(-12) scale(1.25)"/><use href="#spark" transform="translate(158 121) scale(.64)"/>
      <use href="#spark" transform="translate(526 106) rotate(7) scale(.95)"/>
      <use href="#spark" transform="translate(596 267) scale(.7)"/>
      <g fill="#207661"><use href="#pine" transform="translate(577 330) scale(.93)"/><use href="#pine" transform="translate(64 362) scale(.84)"/><use href="#pine" transform="translate(609 362) scale(1.35)"/></g>
      <path fill="#c2e2cf" stroke="none" d="M-55 435 Q30 330 176 349 T439 341 Q570 297 681 324V450Z"/>
      <path fill="#fffaf0" stroke="none" d="M-95 435 Q58 337 232 358 T566 350 Q631 334 681 357V450Z"/>
      <g stroke="none" fill="#b0d6c6"><ellipse cx="328" cy="375" rx="202" ry="16"/><ellipse cx="486" cy="388" rx="85" ry="7"/><ellipse cx="85" cy="394" rx="52" ry="6"/></g>
      <path fill="#a56445" d="M409 300H454V366H409Z"/>
      <path fill="#39a474" d="M431 43Q406 104 333 153Q305 172 372 166Q340 209 289 232Q266 249 339 244Q306 286 249 316Q223 335 314 334Q426 363 561 333Q634 338 609 315Q555 282 523 244Q599 255 570 231Q516 198 492 166Q550 174 529 152Q459 96 431 43Z"/>
      <path d="M365 166Q435 182 496 166M332 245Q432 266 533 245M274 324Q412 357 585 324" stroke="#216849" strokeWidth="7"/>
      <path d="M371 135Q430 93 491 135M332 213Q439 143 530 213M281 306Q427 211 579 306" stroke="#ffdf80" strokeWidth="4"/>
      <g fill="#ff605b"><circle cx="366" cy="138" r="10"/><circle cx="511" cy="159" r="8"/><circle cx="450" cy="233" r="9"/><circle cx="374" cy="302" r="10"/><circle cx="599" cy="324" r="7"/></g>
      <g fill="#ffdf63"><circle cx="487" cy="130" r="8"/><circle cx="320" cy="223" r="10"/><circle cx="425" cy="209" r="8"/><circle cx="487" cy="285" r="10"/><circle cx="547" cy="229" r="8"/></g>
      <g fill="#fff9ee" stroke="none"><circle cx="396" cy="157" r="6"/><circle cx="471" cy="161" r="5"/><circle cx="388" cy="272" r="6"/><circle cx="517" cy="253" r="5"/><circle cx="425" cy="240" r="5"/></g>
      <path fill="#ffdc56" d="M431 17L443 40L470 44L450 63L455 89L431 77L408 89L412 62L393 44L419 40Z"/>
      <path d="M396 33L386 22M466 34L475 22M476 54H491M370 54H385" stroke="#ffdf63" strokeWidth="3"/>
      <g transform="translate(175 381) scale(.82) translate(-245 -381)">
      <g transform="translate(270 260) scale(.525) translate(-765 -769)" clipPath="url(#mascot)">
        <image href="/club/mascot.png" width="1500" height="1500"/>
      </g>
      <g transform="rotate(-9 248 174)">
        <path fill="#f34e42" d="M176 178Q181 132 221 92Q251 60 283 88Q305 111 341 131L310 148L293 130L314 179Z"/>
        <path fill="#bd3432" stroke="none" d="M293 130L270 110L289 151L303 151Z"/>
        <path fill="#fff9eb" d="M173 162Q237 143 313 163Q331 167 324 187Q321 195 310 192Q243 175 178 193Q161 196 161 180Q160 166 173 162Z"/>
        <circle cx="337" cy="139" r="17" fill="#fff9eb"/>
      </g>
      <path d="M201 280Q249 302 302 281L309 298Q257 324 193 298Z" fill="#ec5142"/>
      <path d="M211 286L219 306M238 293L244 311M267 292L273 309M291 287L297 302" stroke="#fff1cf" strokeWidth="7"/>
      </g>
      <g transform="translate(493 367) scale(.78) rotate(5)">
        <rect x="-44" y="-30" width="92" height="74" rx="5" fill="#ed5749"/><rect x="-49" y="-40" width="102" height="24" rx="5" fill="#ff6952"/>
        <path fill="#ffde62" d="M-7-40H11V44H-7ZM2-40C-53-41-26-88 2-40C27-89 59-40 2-40Z"/>
      </g>
      <g transform="translate(424 375) scale(.83) rotate(-6)">
        <rect x="-35" y="-21" width="72" height="50" rx="4" fill="#bcb1f0"/><rect x="-38" y="-27" width="78" height="15" rx="3" fill="#ded4ff"/>
        <path fill="#fff5d6" d="M-5-27H9V29H-5ZM2-27C-37-25-17-65 2-27C16-64 44-26 2-27Z"/>
      </g>
      <use href="#die" transform="translate(76 366) rotate(-18) scale(.95)"/>
      <use href="#die" transform="translate(552 381) rotate(15) scale(.66)"/>
      <use href="#spark" transform="translate(54 265) rotate(8) scale(.74)"/>
      {gifts.map((gift, i) => {
        const [x, y, tilt] = places[i];
        const own = mine === gift.id;
        const bow = own ? "#ffda4c" : ["#ff8170", "#ceb1ff", "#ffb4cd"][i % 3];
        return <g key={gift.id + (own ? "-mine" : "")} transform={`translate(${x} ${y}) rotate(${tilt})`}>
          <a href={gift.slug ? `/game/${gift.slug}` : gift.source || resultsHref} className="tree-gift" aria-label={`${own ? "내 선물, " : ""}${gift.name} ${gift.count}표, 게임 보기`}>
            <title>{`${gift.name} · ${gift.count}표`}</title>
            <g className="gift-wrap">
              <path d="M0 -50V-27" stroke="#ffefa7" strokeWidth="3"/>
              <rect x="-34" y="-27" width="68" height="67" rx="8" fill="#201f39" strokeWidth="3"/>
              <rect x="-34" y="-31" width="68" height="67" rx="8" fill={own ? "#ffdf60" : "#fffaf0"} strokeWidth="3"/>
              <BoxFront key={gift.image} gift={gift}/>
              <path d="M0-31C-42-28-20-61 0-31C22-61 42-28 0-31Z" fill={bow} strokeWidth="3"/>
              <circle cy="-31" r="5" fill={bow} strokeWidth="2.5"/>
              <g transform="translate(29 28)" strokeWidth="2.5">
                <rect x="-15" y="-12" width={gift.count > 99 ? 44 : 30} height="24" rx="12" fill={bow}/>
                <text x={gift.count > 99 ? 7 : 0} y="5" fontSize="15" textAnchor="middle" fontWeight="900" fill="#201f39" stroke="none">{gift.count > 999 ? "999+" : gift.count}</text>
              </g>
            </g>
          </a>
        </g>;
      })}
    </svg>
  );
}

function BoxFront({ gift }: { gift: Gift }) {
  const [broken, setBroken] = useState(false);
  if (!broken && gift.image !== "/club/dice.svg") {
    return <image href={gift.image} x="-29" y="-26" width="58" height="57" preserveAspectRatio="xMidYMid meet" onError={() => setBroken(true)}/>;
  }
  const chars = Array.from(gift.name.replace(/\s+/g, ""));
  return <g stroke="none" fill="#201f39" fontWeight="900" textAnchor="middle">
    <rect x="-29" y="-25" width="58" height="55" rx="4" fill="#e2d9ff"/>
    <text y={chars.length > 4 ? -2 : 7} fontSize="13">{chars.slice(0,4).join("")}</text>
    {chars.length > 4 && <text y="13" fontSize="13">{chars.slice(4,chars.length > 8 ? 7 : 8).join("")}{chars.length > 8 && "…"}</text>}
  </g>;
}
