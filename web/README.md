# 서야모 보드게임 모임

홈에서 크리스마스 투표와 카드뉴스를 소개합니다. 소장 머더 미스터리와 후기는 `/mystery`, 게임과 자료는 `/games`, 카드뉴스는 `/magazine`, 대여 신청은 `/rentals`, 참깨하우스 예약과 이용 안내는 `/azit`에서 제공합니다.

## 개편본 운영 준비

기존 DB에서는 `public.requests`와 `public.space_admins`를 확인한 뒤 신규 스크립트 `supabase/rentals.sql`, `supabase/awards.sql`, `supabase/mystery-reviews.sql`을 적용합니다. 새 프로젝트에서는 먼저 아래의 스키마와 참깨하우스 설정이 필요합니다. 운영 변경 전에 백업과 스테이징 검증을 권장합니다.

- 서야모의 `/games`는 기본으로 책장 그림과 층별 선반을 표시합니다. `/games?view=cards`로 표지 모음을 바로 열 수 있습니다. 대여 예약은 `/rentals`의 게임 표지 카드를 눌러 신청합니다. 두 화면의 바로 가기는 검색어를 유지하고, `/rentals?game=<slug>`는 해당 게임의 일정과 신청서를 엽니다.
- `supabase/shelf.sql`로 `game_shelf_locations`를 만든 뒤 참깨하우스 운영자가 게임 상세에서 위치를 저장합니다. 기본은 비공개입니다. 방문자에게는 공개한 위치만 전달합니다. 개인 사진과 게임별 배치 자료는 배포 파일에서 제외합니다.
- 책장 A는 왼쪽, B는 가운데, C는 오른쪽입니다. 책장 위는 0단, 첫 선반은 1단, 냉장고 위는 A 4단입니다. 칸에 `1번`, `2번`처럼 적으면 그림에서 정해진 상자에 연결됩니다. 그림에 자리가 부족해도 층별 선반에는 모두 표시됩니다.
- 대여는 신청 후 운영자가 `/rentals/admin`에서 승인하거나 거절하고 반납을 처리합니다. 확정 기간에는 반납일도 포함합니다. 같은 게임의 확정 일정이 중복되면 DB가 승인을 거절합니다.
- `/awards`에서 올해의 보드게임, 올해의 머더 미스터리, 내년에 해보고 싶은 게임을 각각 뽑습니다. 같은 브라우저 쿠키로 부문별 한 표와 전체 공개 글 한 개를 수정할 수 있습니다. 쿠키 삭제나 다른 기기 사용에 따른 중복 참여는 막지 않습니다. 관리자만 글을 숨길 수 있습니다.
- 게임 찾기와 투표에서 한글·영문·초성·보드라이프 게임 주소나 번호를 검색할 수 있습니다. `/games?q=테이크타임`, `/awards?q=21360#ballot`처럼 검색 결과로 바로 연결할 수 있습니다. 보드라이프 버튼을 누르면 해당 사이트의 게임 검색이나 상세 페이지가 새 창에서 열립니다. 소장 및 대여 목록은 바뀌지 않습니다.
- 투표에서 해외 검색을 누르면 등록된 한글 제목의 영문명으로 BGDB를 조회합니다. 영문명이 없으면 입력한 이름을 사용합니다. 해외 검색에 실패해도 기본 후보를 고르거나 제목을 직접 입력할 수 있습니다.
- 투표가 반영되면 홈과 투표 화면에 해당 상자가 걸립니다. 같은 게임의 득표수는 묶어 표시합니다. 내 표는 노란색 리본으로 표시하며 참가자의 신원은 트리에 표시하지 않습니다.
- `/mystery`에는 `data/mystery-shelf.json`의 소장 순서로 29개를 표시합니다. 운명의 세 여신은 서재와 머미 투표에서 한 묶음이고, 개별 작품 상세와 리뷰는 31종입니다. `space_admins` 운영자가 작품당 별점 하나와 공개 글 하나를 작성·수정·삭제합니다. 테스트 미리보기는 개발 모드, 로컬 호스트, `AWARDS_PREVIEW=1`, `SUPABASE_SERVICE_ROLE_KEY=local-fixture`가 모두 맞을 때만 메모리를 씁니다.
- 개발 환경에서만 `AWARDS_PREVIEW=1`로 켜면 투표와 글이 메모리에 저장됩니다. 이 값은 예약이나 대여 DB에는 영향을 주지 않습니다. 테스트할 때 별도 DB를 사용하고 실제 알림 웹후크를 비워 두세요.
- 이번 개편에 사용한 매거진 표지와 게임 상자의 재게시 권한은 공개 전 확인이 필요합니다.

검증은 Node 24에서 `node --experimental-strip-types --test tests/*.test.ts tests/*.test.mjs`, `npm run lint`, `npx tsc --noEmit`, `npm run build`로 합니다.

Next.js 16 + Tailwind 4 + Supabase. PWA로 홈화면에 설치할 수 있습니다.

## 실행

```bash
npm install
npm run dev        # http://localhost:3000
```

## 배포 전 설정

`.env.example`을 `.env.local`로 복사하고 채웁니다. 신청 내역은 Supabase에 저장하고
새 신청 알림은 Discord 웹후크로 보냅니다. 저장에 실패하면 성공으로 응답하지 않으며,
Discord 장애가 저장된 예약을 취소하지는 않습니다.

| 변수 | 용도 |
| --- | --- |
| `DISCORD_WEBHOOK_URL` | 신청이 오면 디스코드 채널에 임베드로 전송 |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 로그인과 실시간 예약 갱신 |
| `SUPABASE_SERVICE_ROLE_KEY` | 비공개 신청 저장·조회와 관리자 확인 |

아지트 기능을 배포한다면 `supabase/schema.sql`을 SQL Editor에 붙여넣어 실행하세요.
RLS는 켜두고 정책을 만들지 않습니다 — 서버(service role)만 접근하므로 연락처가
공개로 새지 않습니다.

Vercel에 올릴 때는 같은 변수를 프로젝트 환경 변수에 넣으면 됩니다.

## 보드게임 아지트 예약

아지트 예약은 Supabase가 필수입니다. 먼저 `supabase/schema.sql`, 다음으로
`supabase/azit.sql`을 SQL Editor에서 실행합니다. 예약표에는 시간과 상태만 공개되며
이름·연락처는 service role을 쓰는 서버와 허용된 관리자만 조회합니다. 신청이 저장되면
기존 `DISCORD_WEBHOOK_URL`로 알림을 보내고, 승인은 웹사이트의 `/azit/admin`에서 합니다.
아지트 디스코드 알림에는 예약 번호·시간·인원·확인할 조건과 관리 링크만 들어갑니다.
이름·연락처·메모는 디스코드에 보내지 않습니다. 알림이 실패해도 예약은 유지하며,
신청자에게 운영자에게 직접 알려달라는 안내를 표시합니다.

관리자는 Supabase Dashboard의 Authentication → Users에서 본인 UUID를 확인한 뒤 SQL
Editor에서 직접 등록합니다. 이메일·프로필 권한·첫 로그인 사용자를 자동으로 관리자로
지정하지 않습니다.

```sql
insert into public.space_admins (user_id)
values ('Supabase Auth 사용자 UUID')
on conflict (user_id) do nothing;
```

예약은 한국시간 10분 단위, 최대 24시간, 90일 이내로 접수합니다. 자정을 넘길 때는 종료
날짜를 따로 선택해야 합니다. 월 이용권 사용자가 최소 1명 필요하며 관리자가 실제 소유자를 확인한
뒤 승인합니다. 결제 기능은 없고 주차·심야 동행 요청도 승인 전에 관리자가 확인합니다.

`azit.sql`은 겹치는 접수중/확정 예약을 DB 제약으로 막고 `azit-availability` 주제에
`booking_changed` 이벤트를 방송합니다. 방송 실패는 예약 저장을 취소하지 않으므로 화면은
실시간 구독과 주기적 재조회 모두를 사용해야 합니다. DB 제약 확인용 `tests/azit-db.sql`은
비운영 DB에서 실행하며 마지막에 항상 롤백합니다.

예약 규칙과 API 검사는 Node.js 24에서 실행합니다. API 검사는 저장소·로그인을 대체해
개인정보 공개 범위, 권한, 접수 실패·충돌을 확인하며 실제 예약을 만들지 않습니다.

```bash
node --experimental-strip-types --test tests/azit.test.ts tests/azit-api.test.mjs tests/notify.test.ts
npx tsc --noEmit
```

공개 시간표는 실시간 신호를 받으면 다시 조회하고, 연결 상태와 무관하게 15초마다
보완 조회합니다. 실제 DB 충돌 제약·실시간 이벤트는 마이그레이션 적용 후 별도로 확인해야 합니다.

## 두 번째 컬렉션

같은 코드가 두 사람의 컬렉션을 서비스합니다. 어느 쪽인지는 코드 분기가 아니라
Vercel 프로젝트의 환경 변수가 정합니다.

| 변수 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_COLLECTION` | 비우면 `data/games.json`(주 컬렉션), `b`면 `data/games.b.json` |
| `NEXT_PUBLIC_SITE_TITLE` | 헤더·`<title>`·홈화면 설치 이름 |

`b`로 띄운 사이트는 **목록 전용**입니다 — 모임 신청·랭킹·플레이 카드 라우트가
404를 돌려주고 네비게이션에서도 빠집니다. 그래서 그 프로젝트에는 Supabase도
알림 채널도 넣을 필요가 없습니다.

두 값 모두 `NEXT_PUBLIC_` 접두사라 **빌드 시점에 박힙니다.** 바꾸면 재배포해야
반영됩니다.

데이터는 `python export_collection_b.py`로 다시 만듭니다
(`inputs/collection_b.tsv` = 소장 목록, `inputs/collection_b_ids.json` = 보드라이프 id).


## 데이터 갱신

게임 데이터와 자료는 상위 폴더의 파이썬 파이프라인이 만듭니다. 캐시된 보드라이프
HTML만 읽으므로 네트워크 없이 다시 돌릴 수 있습니다.

```bash
cd ..
source venv/bin/activate
python export_web_data.py    # -> web/data/games.json
python build_materials.py    # -> web/public/materials/ + web/data/materials.json
```

원본 엑셀은 그대로 두고 `export_web_data.py`의 추가 목록(`CURATED_GAMES`)과 판매 목록(`SOLD_IDS`)을 반영해 재생성합니다. 표지는 보드라이프 게임 상세의 대표 이미지(`og:image`)를 우선 사용합니다. 새로 대조한 게임은 `web/data/boardlife.json`에 기존 게임 키별로 보드라이프 ID와 원본 URL을 기록합니다. 기존 표지는 `web/public/covers/<id>.jpg`에서 읽고 별도 파일은 `localCover`로 지정합니다. 보드라이프에 없는 게임은 확인된 개별 표지를 유지합니다. 기존 게임 키와 상세 주소는 투표, 리뷰, 대여 이력을 위해 유지합니다. 야단법석 달리기는 두 번째 목록의 기존 게임 정보를 재사용합니다.

새 자료를 붙이려면 `build_materials.py`의 `MAP`에
`(게임 한글명, 종류, 라벨, 파일명)` 한 줄을 추가하세요. 2.5MB가 넘는 PDF는
130 DPI로 자동 재압축됩니다.

## 인스타 피드 이미지

```bash
cd ..
python make_insta.py posts/example.yaml    # -> output/instagram/example/*.png
```

`posts/*.yaml`에 게임 이름·사진·등수·후기만 쓰면 영문명·커버·난이도·평점·인원·시간·
소개글은 `games.json`에서 자동으로 채워집니다. 템플릿은 `review`(후기),
`intro`(소개), `rules`(간단 규칙) 세 가지입니다. 내용이 캔버스를 넘치면 렌더할 때
경고가 찍히므로, 그때만 후기를 줄이거나 스텝을 빼면 됩니다.

## 구조

- `src/lib/games.ts` — 게임 데이터 로딩, 인원 적합도(`playerFit`), 표시용 포매터
- `src/components/GameCard.tsx` — 인쇄 카드와 같은 디자인. 그리드에서 hover하면
  카드 위에 설명·베스트/추천 인원·디자이너·순위가 뜹니다
- `src/components/GameSheet.tsx` — 카드를 누르면 열리는 액션 시트
  (대여 예약 / 모임 열어주세요 / 플레이 기록 / 상세)
- `src/lib/collection.ts` — 플레이 기록. 계정이 없으므로 localStorage에 저장하고,
  기록한 게임의 카드가 「내 카드」에서 열립니다
- `src/app/api/requests/route.ts` — 신청 접수. 허니팟 + IP당 10분 5건 제한

## 서야모 단독 배포

두 Vercel 프로젝트가 같은 저장소를 사용합니다. 서야모만 배포할 때 커밋 제목에 `[seoyamo-only]`를 넣으면 `vercel.json`의 빌드 조건이 두 번째 컬렉션을 건너뜁니다. 공통 업데이트는 표시 없이 배포합니다.
