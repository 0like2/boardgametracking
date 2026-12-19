-- 운영자가 기록하는 보드게임 책장 위치입니다.

begin;

create table if not exists public.game_shelf_locations (
  game_id    text primary key,
  bookcase   text not null check (
    char_length(bookcase) between 1 and 12
    and bookcase = btrim(bookcase)
    and bookcase !~ '[[:cntrl:]]'
    and bookcase !~* '(https?://|www\.|@|([0-9][ .()\-]?){9,})'
  ),
  shelf_row  integer not null check (shelf_row between 0 and 30),
  slot       text not null default '' check (
    char_length(slot) <= 12
    and slot = btrim(slot)
    and slot !~ '[[:cntrl:]]'
    and slot !~* '(https?://|www\.|@|([0-9][ .()\-]?){9,})'
  ),
  is_public  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists game_shelf_locations_order_idx
  on public.game_shelf_locations (bookcase, shelf_row, slot);

alter table public.game_shelf_locations enable row level security;

revoke all on table public.game_shelf_locations from public, anon, authenticated;
grant select, insert, update, delete on table public.game_shelf_locations to service_role;

-- 정책을 만들지 않습니다. 공개 여부와 운영자 쓰기는 서버에서만 처리합니다.

commit;
