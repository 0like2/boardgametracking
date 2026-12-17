-- 기존 단일 부문의 표와 한마디를 보존하면서 3개 부문으로 확장합니다.
begin;

create table if not exists public.award_votes (
  voter_id   uuid not null,
  game_id    text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.award_votes
  add column if not exists category text not null default 'game'
    check (category in ('game', 'mystery', 'wish')),
  add column if not exists nominee jsonb;

do $$
begin
  if exists (select 1 from pg_constraint where conrelid = 'public.award_votes'::regclass
      and conname = 'award_votes_pkey' and array_length(conkey, 1) = 1) then
    alter table public.award_votes drop constraint award_votes_pkey;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.award_votes'::regclass and contype = 'p') then
    alter table public.award_votes add primary key (voter_id, category);
  end if;
end
$$;

create table if not exists public.award_messages (
  id         uuid primary key default gen_random_uuid(),
  voter_id   uuid not null unique,
  nickname   text not null check (char_length(nickname) between 2 and 20),
  body       text not null check (char_length(body) between 1 and 80),
  game_id    text,
  hidden     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists award_votes_game_id_idx on public.award_votes (game_id);
create index if not exists award_messages_visible_idx on public.award_messages (hidden, created_at desc);

alter table public.award_votes enable row level security;
alter table public.award_messages enable row level security;

revoke all on table public.award_votes, public.award_messages from public, anon, authenticated;
grant select, insert, update, delete on table public.award_votes, public.award_messages to service_role;

-- 정책을 만들지 않습니다. 브라우저 키는 접근할 수 없고 서버 service role만 읽고 씁니다.

commit;
