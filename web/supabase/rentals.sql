-- 보드게임 대여 확정 기간 충돌 방지. Supabase SQL Editor에서 한 번 실행합니다.

begin;

create extension if not exists btree_gist;

alter table public.requests
  add column if not exists rental_game_slug text,
  add column if not exists rental_start date,
  add column if not exists rental_end date;

-- 기존 사이트에서 들어온 대기 신청도 허용합니다. 확정할 때 기간을 필수로 검증합니다.
-- 기존 확정분의 날짜가 잘못되었거나 중복이면 전체 변경을 롤백합니다.
update public.requests
set
  rental_game_slug = nullif(payload->>'gameSlug', ''),
  rental_start = (payload->>'pickupDate')::date,
  rental_end = (payload->>'returnDate')::date
where type = 'rental' and status = 'approved' and rental_game_slug is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'requests_valid_rental_period'
      and conrelid = 'public.requests'::regclass
  ) then
    alter table public.requests
      add constraint requests_valid_rental_period check (
        type <> 'rental' or status <> 'approved' or (
          rental_game_slug is not null and
          rental_start is not null and
          rental_end is not null and
          rental_start <= rental_end
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'requests_no_approved_rental_overlap'
      and conrelid = 'public.requests'::regclass
  ) then
    alter table public.requests
      add constraint requests_no_approved_rental_overlap
      exclude using gist (
        rental_game_slug with =,
        daterange(rental_start, rental_end, '[]') with &&
      ) where (type = 'rental' and status = 'approved');
  end if;
end
$$;

create index if not exists requests_rental_dates_idx
  on public.requests (rental_game_slug, rental_start, rental_end)
  where type = 'rental';

commit;
