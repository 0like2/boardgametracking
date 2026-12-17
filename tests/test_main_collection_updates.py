import json
from pathlib import Path

from export_web_data import CURATED_GAMES, SOLD_IDS, curated_game


ROOT = Path(__file__).parent.parent
EXPECTED_DECEMBER = {
    "포르마지오", "와인 셀러", "그린우드", "올드 킹스 크라운", "칸반 EV",
    "스피크이지", "정령섬: 자연의 화신", "정령섬: 깃털과 화염", "백로성: 교역",
    "아브라카 후?", "광기의 저택 (2판)", "광기의 저택: 뱀이 서린 길", "해녀",
    "해녀 미니 확장", "아르낙의 잊혀진 유적: 모험의 궤", "스노우 콜로니",
    "마네키네 컬렉션", "샤크마게돈", "내 딸은 아무에게도 못줘",
    "아스토리아의 표징: 명탐정 알피 최후의 사건",
    "이세계를 구할 완벽한 파티 입니다만?", "머더 미스터리 미니: 교토 이세계 투어",
    "퇴사하려했을 뿐인데 김부장이 죽은 건에 관하여", "궁신 확장: 충신과 외교관",
    "야단법석 달리기",
    "테러스케이프", "테러스케이프: 치명적인 불멸자들", "테러스케이프: 야수의 본능",
    "테러스케이프: 형체 없는 위험", "테러스케이프: 부패한 증오",
    "오토배틀 챌린저스! 비치컵", "피드 더 크라켄", "누가 치즈를 훔쳤을까?",
    "머더 미스터리 오브 더 데드", "캐슬 콤보", "캐슬 콤보: 감옥 밖으로!",
    "꼬치의 달인",
    "퇴사하자마자 하필 이세계 소환된 건에 관하여",
    "라이노 교수가 아는 다가올 오늘 중의 죽음",
    "최후의 수아레",
    "서스펙트 게임: 클로즈드 서클 미스터리",
    "탐욕",
    "유각관의 살인",
    "에이다",
    "북부대공을 암살하는 법",
    "종이 울릴 때까지 신데렐라",
    "이세계를 구할 완벽한 파티 입니다만? 제로",
    "주말의 살인귀",
    "흑백해로",
}

LATEST_COVER_IDS = {
    "bgg-371433", "terrorscape-lethal-immortals", "terrorscape-feral-instincts",
    "terrorscape-amorphous-peril", "terrorscape-putrefied-enmity", "bgg-390340",
    "bgg-271601", "bgg-294175", "murder-mystery-of-the-dead", "bgg-416851",
    "castle-combo-oubliette", "bgg-264797",
}


def test_curated_games_have_unique_stable_keys():
    games = [curated_game(values) for values in CURATED_GAMES]
    assert len(games) == 36
    assert len({game["id"] for game in games}) == len(games)
    assert len({game["slug"] for game in games}) == len(games)


def test_main_collection_applies_sales_and_purchases():
    games = json.loads((ROOT / "web/data/games.json").read_text())
    by_id = {game["id"]: game for game in games}

    assert len(games) == 158
    assert len(by_id) == len(games)
    assert SOLD_IDS.isdisjoint(by_id)
    assert sum(game["batch"] == "12월" for game in games) == 49
    assert {game["nameKr"] for game in games if game["batch"] == "12월"} == EXPECTED_DECEMBER

    assert by_id["17477"]["nameKr"] == "정령섬: 자연의 화신"
    assert by_id["17477"]["weight"] == 4.46
    assert by_id["perfect-party"]["maxTime"] == 90
    zero = by_id["mystery-perfect-party-zero"]
    assert zero["localCover"] == "/covers/perfect-party.jpg"
    assert zero["mysteryNo"] != by_id["perfect-party"]["mysteryNo"]
    assert sum(game["gameType"] == "머더 미스터리" for game in games) == 30
    assert by_id["20574"]["nameKr"] == "그림자 찾기"
    assert by_id["snow-colony"]["minPlayers"] == 2
    assert by_id["snow-colony"]["maxPlayers"] == 5
    assert by_id["daughter-not-for-anyone"]["maxTime"] == 10
    assert by_id["courtesans-loyalists-diplomats"]["baseGame"] == "궁신"
    assert by_id["terrorscape-amorphous-peril"]["baseGame"] == "테러스케이프"
    assert by_id["terrorscape-amorphous-peril"]["bggId"] == 385270
    assert by_id["terrorscape-putrefied-enmity"]["bggId"] == 423733
    assert by_id["castle-combo-oubliette"]["baseGame"] == "캐슬 콤보"
    assert by_id["castle-combo-oubliette"]["bggId"] == 448182
    assert by_id["21287"]["nameKr"] == "야단법석 달리기"


def test_latest_purchases_have_local_box_covers():
    cover_dir = ROOT / "web/public/covers"

    assert all((cover_dir / f"{game_id}.jpg").stat().st_size > 10_000 for game_id in LATEST_COVER_IDS)



def test_mystery_shelf_matches_owner_list_except_sales():
    games = json.loads((ROOT / "web/data/games.json").read_text())
    mysteries = [g for g in games if g["gameType"] == "머더 미스터리"]
    assert {g["mysteryNo"] for g in mysteries} == set(range(1, 32)) - {6, 10, 11}
    assert {g["id"] for g in mysteries if g["mysteryNo"] == 23} == {"20061", "20296", "20297"}
    assert {g["id"] for g in mysteries if g["mysteryNo"] == 8} == {"20574"}
    assert {"15001", "17119"}.isdisjoint({g["id"] for g in games} | SOLD_IDS)
    assert len({g["slug"] for g in games}) == len(games)
    for g in mysteries:
        cover = g.get("localCover", f"/covers/{g['id']}.jpg")
        assert (ROOT / "web/public" / cover.lstrip("/")).is_file()
