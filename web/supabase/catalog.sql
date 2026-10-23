-- 관리자만 서버 API를 통해 추가하는 컬렉션 항목입니다. 여러 번 실행해도 안전합니다.

create table if not exists public.catalog_games (
  game_id text primary key check (game_id ~ '^[1-9][0-9]{0,11}$'),
  game jsonb not null check (jsonb_typeof(game) = 'object'),
  imported_at timestamptz not null default now()
);

alter table public.catalog_games enable row level security;
revoke all on table public.catalog_games from public, anon, authenticated;
grant select, insert on table public.catalog_games to service_role;
