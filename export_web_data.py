"""Parse the cached Boardlife pages into a single games.json for the web app.

Runs fully offline against cache/boardlife/*.html, so it is safe to re-run.
Output shape is the contract consumed by the Next.js app (web/src/lib/games.ts).
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

import pandas as pd

from src.catalog.boardlife_parser import extract_boardlife_id, parse_boardlife_html
from src.catalog.models import GameInput
from src.catalog.translator import Translator

ROOT = Path(__file__).parent
MASTER = ROOT / "output/2026-07-05/게임목록_3월_5월_7월.xlsx"
CACHE = ROOT / "cache/boardlife"
CARDS = ROOT / "output/2026-07-05/images/cards"
OUT = ROOT / "web/data/games.json"
SECONDARY = ROOT / "web/data/games.b.json"

# These games were sold after the source spreadsheet was made. Keeping the
# exclusions here prevents a later offline rebuild from putting them back.
SOLD_IDS = {
    "13588", "7180", "5222", "16895", "21216",
    "17156", "17279", "17173", "17290",
}

# Not in the owner's revised mystery list. These are not recorded as sales.
UNLISTED_IDS = {"15001", "17119"}
MYSTERY_SHELF = ROOT / "web/data/mystery-shelf.json"

# Games registered after the spreadsheet's last batch, including older purchases. Blank values are intentional
# where neither the owner's rulebooks nor a reliable public listing had data.
CURATED_GAMES = [
    ("20722", 430533, "포르마지오", "Formaggio", 2025, 1, 4, 30, 45, 14, 2.40, None, "전략게임", None),
    ("bgg-411033", 411033, "와인 셀러", "Wine Cellar", 2025, 1, 8, 20, 20, 10, 1.63, None, "가족게임", None),
    ("bgg-469383", 469383, "그린우드", "Greenwood", 2026, 1, 4, 40, 160, 14, None, None, "전략게임", None),
    ("bgg-357873", 357873, "올드 킹스 크라운", "The Old King's Crown", 2025, 1, 4, 60, 120, None, 3.72, None, "전략게임", None),
    ("bgg-284378", 284378, "칸반 EV", "Kanban EV", 2020, 1, 4, 60, 180, 12, 4.30, None, "전략게임", None),
    ("18671", 375459, "스피크이지", "Speakeasy", 2025, 1, 4, 40, 160, 14, 4.10, None, "전략게임", None),
    ("17477", 365137, "정령섬: 자연의 화신", "Spirit Island: Nature Incarnate", 2023, 1, 6, 90, 180, 14, 4.46, None, "전략게임", "정령섬"),
    ("17475", 356510, "정령섬: 깃털과 화염", "Spirit Island: Feather & Flame", 2022, 1, 4, 90, 120, 14, 4.44, None, "전략게임", "정령섬"),
    ("white-castle-trade", None, "백로성: 교역", "The White Castle: Trade", 2026, 1, 4, 80, 80, None, None, None, "전략게임", "백로성"),
    ("22216", None, "아브라카 후?", "Abraca Who?", 2026, 3, 6, 15, 15, 8, None, None, "가족게임", None),
    ("7212", 205059, "광기의 저택 (2판)", "Mansions of Madness: Second Edition", 2016, 1, 5, 120, 180, 14, 2.70, None, "테마게임", None),
    ("bgg-256633", 283094, "광기의 저택 (2판): 뱀이 서린 길", "Mansions of Madness: Path of the Serpent", 2019, 1, 5, 120, 180, 14, 3.00, None, "테마게임", "광기의 저택 (2판)"),
    ("22056", None, "해녀", "Sea Divers of Jeju", 2026, 2, 5, 30, 30, 8, None, None, "전략게임", None),
    ("haenyeo-mini", 468868, "해녀: 미니 확장", "Sea Divers of Jeju: Mini Expansion", 2026, 2, 5, 20, 40, 9, None, None, "전략게임", "해녀"),
    ("20693", None, "아르낙의 잊혀진 유적: 모험의 궤", "Lost Ruins of Arnak: Adventure Chest", 2025, 1, 4, 30, 120, 12, None, None, "전략게임", "아르낙의 잊혀진 유적"),
    ("snow-colony", 447267, "스노우 콜로니", "Snow Colony", 2025, 2, 5, 30, 60, 6, None, None, "전략게임", None),
    ("manekine-collection", 433462, "마네키네콜렉션", "Manekine Collection", 2024, 2, 4, 30, 30, 8, 1.00, None, "가족게임", None),
    ("sharkmageddon", 381878, "샤크마게돈", "Sharkmageddon", 2021, 2, 6, 10, 15, 10, 1.00, None, "파티게임", None),
    ("daughter-not-for-anyone", None, "내 딸은 아무한테나 못 줘", "", 2017, 2, 6, 10, 10, 10, None, None, "파티게임", None),
    ("astoria-sign", None, "아스토리아의 표징: 명탐정 알피 최후의 사건", "", 2023, 5, 5, 120, 120, 14, None, None, "머더 미스터리", None),
    ("perfect-party", None, "이세계를 구할 완벽한 파티 입니다만?", "", 2024, 4, 4, 90, 120, 15, None, None, "머더 미스터리", None),
    ("kyoto-isekai-tour", 419570, "머더 미스터리 미니: 교토 이세계 투어", "", 2022, 4, 4, 90, 90, 15, None, None, "머더 미스터리", None),
    ("manager-kim", None, "퇴사하려 했을 뿐인데 김부장이 죽은 건에 관하여", "", 2024, 4, 5, 120, 120, 12, None, None, "머더 미스터리", None),
    ("courtesans-loyalists-diplomats", None, "궁신 확장: 충신과 외교관", "Courtisans: Loyalists & Diplomats", 2026, 2, 6, 20, 20, 8, None, None, "가족게임", "궁신"),
    ("bgg-371433", 371433, "테러스케이프", "Terrorscape", 2023, 2, 4, 30, 45, 14, None, None, "테마게임", None),
    ("terrorscape-lethal-immortals", 385271, "테러스케이프: 치명적인 불멸자들", "Terrorscape: Lethal Immortals", 2023, 2, 4, 30, 45, 14, None, None, "테마게임", "테러스케이프"),
    ("terrorscape-feral-instincts", 385269, "테러스케이프: 야수의 본능", "Terrorscape: Feral Instincts", 2023, 2, 4, 30, 45, 14, None, None, "테마게임", "테러스케이프"),
    ("terrorscape-amorphous-peril", 385270, "테러스케이프: 형체 없는 위험", "Terrorscape: Amorphous Peril", 2023, 2, 4, 30, 45, 14, None, None, "테마게임", "테러스케이프"),
    ("terrorscape-putrefied-enmity", 423733, "테러스케이프: 부패한 증오", "Terrorscape: Putrefied Enmity", 2025, 2, 4, 30, 45, 14, None, None, "테마게임", "테러스케이프"),
    ("bgg-390340", 390340, "오토배틀 챌린저스! 비치컵", "Challengers! Beach Cup", 2023, 1, 8, 45, 45, 8, None, None, "가족게임", None),
    ("bgg-271601", 271601, "피드 더 크라켄", "Feed the Kraken", 2022, 5, 11, 45, 90, 12, 2.20, None, "파티게임", None),
    ("bgg-294175", 294175, "누가 치즈를 훔쳤을까?", "Cheese Thief", 2020, 4, 8, 10, 10, 8, 1.13, None, "파티게임", None),
    ("murder-mystery-of-the-dead", None, "머더 미스터리 오브 더 데드", "Murder Mystery of the Dead", 2021, 7, 8, 180, 180, 15, None, None, "머더 미스터리", None),
    ("bgg-416851", 416851, "캐슬 콤보", "Castle Combo", 2024, 2, 5, 10, 25, 10, None, None, "가족게임", None),
    ("castle-combo-oubliette", 448182, "캐슬 콤보: 감옥 밖으로!", "Castle Combo: Out of the Oubliette!", 2025, 2, 5, 10, 25, 10, None, None, "가족게임", "캐슬 콤보"),
    ("bgg-264797", 264797, "꼬치의 달인", "Kushi Express", 2019, 2, 4, 20, 20, 6, 1.20, None, "가족게임", None),
    ("23039", None, "이 세계에 오신 것을 환영합니다", "", 2026, 4, 4, 130, 130, 15, None, None, "머더 미스터리", None),
    ("21855", 463441, "플립 7 매운맛 추가!", "Flip 7: With A Vengeance", 2026, 3, 28, 20, 20, 8, None, 6.5, "파티게임", None),
    ("21360", 440540, "테이크 타임", "Take Time", 2025, 2, 4, 30, 30, 10, 1.25, 7.8, "협력게임", None),
    ("15953", 368966, "아크 노바: 마린 월드", "Ark Nova: Marine Worlds", 2023, 1, 4, 90, 150, 14, 3.83, 7.9, "전략게임", "아크 노바"),
    ("14424", 335275, "월링 위치크래프트", "Whirling Witchcraft", 2021, 2, 5, 15, 30, 14, 1.83, 7.0, "가족게임", None),
    ("9881", 262722, "정령섬: 찢긴 땅", "Spirit Island: Jagged Earth", 2020, 1, 6, 90, 120, 13, 4.52, 6.6, "전략게임", "정령섬"),
    ("4687", 67877, "블리츠", "Blitz", 2010, 3, 6, 30, 30, 10, 1.04, 6.9, "파티게임", None),
    # Confirmed on the shelves in December. The batch tracks registration, not purchase.
    ("bgg-175640", 175640, "비뉴스 딜럭스 에디션", "Vinhos: Deluxe Edition", 2016, 1, 4, 90, 180, 12, 3.99, None, "전략게임", None),
    ("bgg-342479", 342479, "어쌔신 크리드 올로그 주사위 게임", "Orlog: Assassin's Creed Valhalla Dice Game", 2021, 2, 2, 10, 30, 8, 1.36, None, "전략게임", None),
    ("19013", 371794, "몬스터를 먹자! 던전밥 보드게임", "Monster Eater: A Delicious in Dungeon Board Game", 2022, 2, 5, 45, 45, 10, 1.88, None, "카드게임", None),
    ("bgg-336794", 336794, "갤럭시 트러커", "Galaxy Trucker", 2021, 2, 4, 20, 30, 8, 2.26, None, "가족게임", None),
    ("bgg-255615", 255615, "착한 녀석들", "GoodCritters", 2018, 4, 8, 30, 45, 12, None, None, "파티게임", None),
    ("bgg-284653", 284653, "마인드 MGMT", "Mind MGMT: The Psychic Espionage Game", 2021, 1, 5, 60, 60, 13, 2.92, None, "전략게임", None),
]


def extract_description(html: bytes) -> str:
    """Boardlife keeps the Korean blurb in `.content.description`."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    for el in soup.select(".content.description"):
        text = el.get_text(" ", strip=True)
        # The "+ 더보기" toggle lives in a sibling; strip it if it leaked in.
        text = re.sub(r"\+?\s*더보기\s*$", "", text).strip()
        if text:
            return text
    return ""


_REC_RE = re.compile(r"추천\s*:?\s*(\d+)(?:\s*-\s*(\d+))?")
_RANK_RE = re.compile(r"종합\s*([\d,]+)\s*위")


def extract_recommended(html: bytes) -> list[int]:
    """`.recommend-player` carries both 베스트 and 추천; the parser only keeps
    베스트, so pull 추천 (playable-but-not-optimal counts) separately."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    el = soup.select_one(".recommend-player")
    if not el:
        return []
    m = _REC_RE.search(el.get_text(" ", strip=True))
    if not m:
        return []
    lo = int(m.group(1))
    hi = int(m.group(2)) if m.group(2) else lo
    return list(range(lo, hi + 1))


def extract_rank(html: bytes) -> int | None:
    """Boardlife's overall rank, stated in the page's meta description."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    meta = soup.find("meta", attrs={"name": "description"})
    if not meta:
        return None
    m = _RANK_RE.search(meta.get("content") or "")
    return int(m.group(1).replace(",", "")) if m else None


_BL = "https://boardlife.co.kr"

# Title keywords win over the Boardlife category, because 점수판/개인매트 are
# filed under generic categories but are exactly what people look for.
_KIND_BY_KEYWORD: list[tuple[str, tuple[str, ...]]] = [
    ("점수판", ("점수판", "점수표", "스코어", "득점판", "계산기")),
    ("개인판", ("개인매트", "개인 매트", "개인판", "개인 보드", "플레이어 보드", "플레이 매트", "플레이매트")),
    ("참조표", ("참조표", "참조 표", "리마인더", "도움표", "치트", "cheat")),
    ("요약표", ("요약", "한장", "one sheet", "onesheet", "정리")),
]

_KIND_BY_CATEGORY = {
    "참조표": "참조표",
    "요약룰": "요약표",
    "한국어룰북": "룰북",
    "한글화자료": "한글화",
}


def classify_material(category: str, title: str) -> str:
    low = title.lower()
    for kind, keywords in _KIND_BY_KEYWORD:
        if any(k.lower() in low for k in keywords):
            return kind
    return _KIND_BY_CATEGORY.get(category, "기타")


def extract_boardlife_files(html: bytes) -> list[dict]:
    """The 자료실 index is embedded in every cached game page."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    out: list[dict] = []
    seen: set[str] = set()

    for a in soup.select('a[href*="tb=info_files"]'):
        href = a.get("href") or ""
        if href in seen:
            continue
        seen.add(href)

        cat_el = a.select_one(".category")
        title_el = a.select_one(".title")
        if not title_el:
            continue

        category = cat_el.get_text(strip=True) if cat_el else ""
        title = title_el.get_text(" ", strip=True)
        if not title:
            continue

        out.append(
            {
                "kind": classify_material(category, title),
                "category": category,
                "label": title,
                "url": _BL + href if href.startswith("/") else href,
            }
        )
    return out


def shorten(text: str, limit: int = 95) -> str:
    """One-line teaser for the card overlay, cut on a sentence when possible."""
    if not text:
        return ""
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return text

    head = text[:limit]
    cut = max(head.rfind("."), head.rfind("!"), head.rfind("?"))
    if cut >= limit * 0.5:
        return head[: cut + 1]
    return head.rstrip() + "…"


def slugify(name_en: str, name_kr: str, bl_id: str) -> str:
    """URL slug: ASCII from the English name, falling back to the Boardlife id."""
    base = unicodedata.normalize("NFKD", name_en or "")
    base = base.encode("ascii", "ignore").decode("ascii").lower()
    base = re.sub(r"[^a-z0-9]+", "-", base).strip("-")
    return base or f"game-{bl_id}"


def card_index(name_kr: str, cards: dict[str, Path]) -> str | None:
    """Card PNGs are named `NNN_한글_이름.png` (spaces → underscores)."""
    key = name_kr.replace(" ", "_").replace("/", "_")
    return cards.get(key)


def curated_game(values: tuple) -> dict:
    (gid, bgg_id, name_kr, name_en, year, min_players, max_players,
     min_time, max_time, min_age, weight, rating, game_type, base_game) = values
    return {
        "id": gid,
        "slug": slugify(name_en, name_kr, gid),
        "bggId": bgg_id,
        "nameKr": name_kr,
        "nameEn": name_en,
        "summary": f"「{base_game}」의 확장입니다." if base_game else "",
        "description": "",
        "year": year,
        "batch": "12월",
        "minPlayers": min_players,
        "maxPlayers": max_players,
        "bestPlayers": [],
        "recPlayers": [],
        "rank": None,
        "minTime": min_time,
        "maxTime": max_time,
        "minAge": min_age,
        "weight": weight,
        "rating": rating,
        "gameType": game_type,
        "categories": [],
        "mechanics": [],
        "designers": [],
        "languageDependence": None,
        "imageUrl": "",
        "cardImage": None,
        "baseGame": base_game,
        "boardlifeFiles": [],
        "boardlifeUrl": f"https://boardlife.co.kr/game/{gid}" if gid.isdigit() else "",
    }


def main() -> int:
    df = pd.read_excel(MASTER, dtype=str)
    translator = Translator()

    # Map "한글_이름" -> filename for the pre-rendered card PNGs
    cards: dict[str, str] = {}
    for p in sorted(CARDS.glob("*.png")):
        stem = p.stem.split("_", 1)[1] if "_" in p.stem else p.stem
        cards[stem] = p.name

    games: list[dict] = []
    missing_cache: list[str] = []
    missing_card: list[str] = []

    for _, row in df.iterrows():
        name_kr = str(row["한글명"]).strip()
        url = str(row.get("boardlife_url", "")).strip()
        bl_id = extract_boardlife_id(url)
        if not bl_id:
            missing_cache.append(f"{name_kr} (no boardlife url)")
            continue

        html_path = CACHE / f"bl_{bl_id}.html"
        if not html_path.exists():
            missing_cache.append(f"{name_kr} (bl_{bl_id}.html)")
            continue

        raw_bgg = str(row.get("BGG_ID", "")).strip()
        try:
            bgg_id = int(float(raw_bgg))
        except (TypeError, ValueError):
            bgg_id = 0

        raw_html = html_path.read_bytes()
        gi = GameInput(bgg_id=bgg_id, name_kr=name_kr, shelf_location="")
        gd = parse_boardlife_html(raw_html, gi)
        description = extract_description(raw_html)

        card = card_index(name_kr, cards)
        if not card:
            missing_card.append(name_kr)

        # best_players "5" or "3-5" -> explicit list of ints
        best: list[int] = []
        if gd.best_players:
            parts = [int(x) for x in re.findall(r"\d+", gd.best_players)]
            if len(parts) == 2:
                best = list(range(parts[0], parts[1] + 1))
            elif parts:
                best = parts

        games.append(
            {
                "id": bl_id,
                "slug": slugify(gd.name_en, name_kr, bl_id),
                "bggId": bgg_id or None,
                "nameKr": name_kr,
                "nameEn": gd.name_en,
                "summary": shorten(description),
                "description": description,
                "year": gd.year_published,
                "batch": str(row.get("구분", "")).strip(),
                "minPlayers": gd.min_players,
                "maxPlayers": gd.max_players,
                "bestPlayers": best,
                "recPlayers": extract_recommended(raw_html),
                "rank": extract_rank(raw_html),
                "minTime": gd.min_playing_time,
                "maxTime": gd.max_playing_time,
                "minAge": gd.min_age,
                "weight": gd.weight,
                "rating": gd.rating,
                "gameType": gd.game_type,
                "categories": [translator.translate(c) for c in gd.categories],
                "mechanics": [translator.translate(m) for m in gd.mechanics],
                "designers": gd.designers,
                "languageDependence": gd.language_dependence,
                "imageUrl": gd.image_url,
                "cardImage": card,
                "baseGame": None,
                "boardlifeFiles": extract_boardlife_files(raw_html),
                "boardlifeUrl": f"https://boardlife.co.kr/game/{bl_id}",
            }
        )

    games = [g for g in games if g["id"] not in SOLD_IDS | UNLISTED_IDS]
    games.extend(curated_game(values) for values in CURATED_GAMES)
    by_id = {g["id"]: g for g in games}
    for entry in json.loads(MYSTERY_SHELF.read_text(encoding="utf-8")):
        gid = entry["id"]
        if "name" in entry:
            game = curated_game((
                gid, None, entry["name"], entry["english"], None, entry["min"], entry["max"],
                entry["time"], entry["time"], None, None, None, "머더 미스터리", None,
            ))
            game["localCover"] = entry["image"]
            games.append(game)
            by_id[gid] = game
        for member in [gid, *entry.get("others", [])]:
            game = by_id[member]
            game["gameType"] = "머더 미스터리"
            game["mysteryNo"] = entry["no"]
            if "series" in entry:
                game["mysterySeries"] = entry["series"]
                game["mysteryGroupId"] = gid
    by_id["20574"]["nameKr"] = "그림자 찾기"
    by_id["17118"]["nameKr"] = "탐정 시드 업다이크: 리썰 캐시"

    # Reuse the already verified secondary-collection record instead of keeping
    # a second hand-copied set of stats for the same edition.
    secondary = {g["id"]: g for g in json.loads(SECONDARY.read_text())}
    magical_athlete = dict(secondary["21287"])
    magical_athlete["batch"] = "12월"
    magical_athlete["weight"] = 1.27
    games.append(magical_athlete)
    games.append({**secondary["19110"], "batch": "12월", "gameType": "전략게임"})
    # Use a local cover when the Korean printing differs from Boardlife's edition.
    covers = {
        "bgg-175640": "vinhos.png", "bgg-342479": "orlog.png",
        "bgg-336794": "galaxy-trucker.webp", "bgg-255615": "goodcritters.webp",
        "bgg-284653": "mind-mgmt.webp",
    }
    for gid, filename in covers.items():
        by_id[gid]["localCover"] = "/covers/" + filename

    # Keep published game IDs and slugs stable for ballots, reviews and rentals.
    boardlife = json.loads((OUT.parent / "boardlife.json").read_text(encoding="utf-8"))
    for game in games:
        source = boardlife.get(game["id"])
        if not source:
            continue
        if "rank" in source:
            game["rank"] = source["rank"]
        if "imageUrl" in source:
            game["boardlifeUrl"] = f"https://boardlife.co.kr/game/{source['id']}"
            game["imageUrl"] = source["imageUrl"]
            if "localCover" in source:
                game["localCover"] = source["localCover"]

    # Boardlife has no blurb for most expansions. Naming the base game is more
    # useful than an empty overlay — and it is something we can state for sure.
    by_name = {g["nameKr"]: g for g in games}
    for g in games:
        if g["summary"]:
            continue
        for sep in (":", " - ", "–"):
            if sep not in g["nameKr"]:
                continue
            base_name = g["nameKr"].split(sep)[0].strip()
            base = by_name.get(base_name)
            if not base or base is g:
                continue
            g["baseGame"] = base_name
            g["summary"] = (
                f"「{base_name}」의 확장. {shorten(base['description'], 60)}"
                if base["description"]
                else f"「{base_name}」의 확장입니다."
            )
            break

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(games, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    print(f"Wrote {len(games)} games -> {OUT}")
    with_best = sum(1 for g in games if g["bestPlayers"])
    with_weight = sum(1 for g in games if g["weight"])
    with_desc = sum(1 for g in games if g["summary"])
    print(f"  best players: {with_best}/{len(games)}")
    print(f"  weight:       {with_weight}/{len(games)}")
    print(f"  summary:      {with_desc}/{len(games)}")
    if missing_cache:
        print(f"  !! no cache ({len(missing_cache)}): {missing_cache[:10]}")
    if missing_card:
        print(f"  !! no card ({len(missing_card)}): {missing_card[:10]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
