-- Notes: one row per recording. Audio is never stored, only the text.
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null,
  raw_transcript text,
  context_name text,
  created_at timestamptz not null default now()
);

create index notes_user_created_idx on public.notes (user_id, created_at desc);

alter table public.notes enable row level security;

create policy "Users read own notes" on public.notes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add own notes" on public.notes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users delete own notes" on public.notes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Daily usage counters for the API routes. No policies: only use_quota() touches this table.
create table public.usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  kind text not null,
  count integer not null default 0,
  primary key (user_id, day, kind)
);

alter table public.usage enable row level security;

-- Counts one call for the signed-in user and returns whether they are still within the limit.
create function public.use_quota(p_kind text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  insert into public.usage (user_id, day, kind, count)
  values (auth.uid(), current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set count = public.usage.count + 1
  returning count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke execute on function public.use_quota(text, integer) from public, anon;
grant execute on function public.use_quota(text, integer) to authenticated;
