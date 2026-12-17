-- 운영자가 작성하는 공개 머더 미스터리 리뷰입니다.

begin;

create table if not exists public.mystery_reviews (
  game_id    text primary key,
  rating     integer not null check (rating between 1 and 5),
  body       text not null check (char_length(body) between 1 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mystery_reviews_updated_at_idx
  on public.mystery_reviews (updated_at desc);

alter table public.mystery_reviews enable row level security;

revoke all on table public.mystery_reviews from public, anon, authenticated;
grant select, insert, update, delete on table public.mystery_reviews to service_role;

-- 정책을 만들지 않습니다. 공개 조회와 운영자 쓰기는 서버에서만 수행합니다.

commit;
