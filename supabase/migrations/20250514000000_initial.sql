-- PaySplit initial schema + RLS

create extension if not exists "pgcrypto";

-- Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Groups
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  constraint groups_name_nonempty check (char_length(trim(name)) > 0)
);

alter table public.groups enable row level security;

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  primary key (group_id, user_id)
);

alter table public.group_members enable row level security;

-- Depends on group_members (must run after that table exists)
create policy "profiles_select_group_peers"
  on public.profiles for select
  using (
    exists (
      select 1
      from public.group_members m1
      join public.group_members m2 on m1.group_id = m2.group_id
      where m1.user_id = auth.uid() and m2.user_id = profiles.id
    )
  );

create or replace function public.is_group_member(gid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = gid and m.user_id = uid
  );
$$;

grant execute on function public.is_group_member(uuid, uuid) to authenticated;

create policy "groups_select_member"
  on public.groups for select
  using (public.is_group_member(id, auth.uid()));

create policy "group_members_select_member"
  on public.group_members for select
  using (public.is_group_member(group_id, auth.uid()));

-- Inserts into group_members are performed only via security definer RPCs
-- (create_group, join_group) so we do not grant direct INSERT policies.

-- RPC: create group + owner row + invite code
create or replace function public.create_group(p_name text)
returns table (group_id uuid, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_id uuid;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if char_length(trim(p_name)) < 1 then
    raise exception 'invalid name';
  end if;

  v_code := upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8));

  insert into public.groups (name, created_by, invite_code)
  values (trim(p_name), auth.uid(), v_code)
  returning id, groups.invite_code into v_group_id, v_code;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, auth.uid(), 'owner');

  return query select v_group_id, v_code;
end;
$$;

grant execute on function public.create_group(text) to authenticated;

-- RPC: join by invite code
create or replace function public.join_group(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select g.id into v_group_id
  from public.groups g
  where upper(g.invite_code) = upper(trim(p_code));

  if v_group_id is null then
    raise exception 'invalid invite code';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, auth.uid(), 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group_id;
end;
$$;

grant execute on function public.join_group(text) to authenticated;

-- Expenses
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  paid_by_user_id uuid not null references auth.users (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null default 'ILS',
  title text not null,
  expense_date date not null default (timezone('utc', now()))::date,
  split_mode text not null default 'equal' check (split_mode in ('equal')),
  created_at timestamptz not null default now(),
  constraint expenses_title_nonempty check (char_length(trim(title)) > 0)
);

alter table public.expenses enable row level security;

create table public.expense_shares (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  share_amount numeric(14, 2) not null check (share_amount >= 0),
  primary key (expense_id, user_id)
);

alter table public.expense_shares enable row level security;

create policy "expenses_select_member"
  on public.expenses for select
  using (public.is_group_member(group_id, auth.uid()));

create policy "expenses_insert_member"
  on public.expenses for insert
  with check (
    public.is_group_member(group_id, auth.uid())
    and paid_by_user_id = auth.uid()
  );

create policy "expense_shares_select_member"
  on public.expense_shares for select
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id and public.is_group_member(e.group_id, auth.uid())
    )
  );

create policy "expense_shares_insert_payer"
  on public.expense_shares for insert
  with check (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id
        and e.paid_by_user_id = auth.uid()
        and public.is_group_member(e.group_id, auth.uid())
    )
  );

-- Settlements
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_user_id uuid not null references auth.users (id) on delete restrict,
  to_user_id uuid not null references auth.users (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  status text not null default 'completed' check (status in ('pending', 'completed')),
  bit_reference text,
  note text,
  created_at timestamptz not null default now(),
  constraint settlements_different_users check (from_user_id <> to_user_id)
);

alter table public.settlements enable row level security;

create policy "settlements_select_member"
  on public.settlements for select
  using (public.is_group_member(group_id, auth.uid()));

create policy "settlements_insert_member"
  on public.settlements for insert
  with check (public.is_group_member(group_id, auth.uid()));

-- Atomic expense + equal shares (payer = auth.uid())
create or replace function public.create_expense(
  p_group_id uuid,
  p_title text,
  p_amount numeric,
  p_participant_ids uuid[],
  p_expense_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expense_id uuid;
  v_ids uuid[];
  n int;
  each_share numeric(14, 2);
  last_share numeric(14, 2);
  idx int;
  v_date date;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if not public.is_group_member(p_group_id, auth.uid()) then
    raise exception 'forbidden';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid amount';
  end if;

  if char_length(trim(coalesce(p_title, ''))) < 1 then
    raise exception 'invalid title';
  end if;

  select coalesce(array_agg(x order by x), '{}'::uuid[]) into v_ids
  from unnest(coalesce(p_participant_ids, '{}'::uuid[])) as t(x);

  n := cardinality(v_ids);
  if n is null or n < 1 then
    raise exception 'participants required';
  end if;

  if not (auth.uid() = any (v_ids)) then
    raise exception 'payer must be included in split';
  end if;

  if exists (
    select 1
    from unnest(v_ids) as uid(x)
    where not public.is_group_member(p_group_id, x)
  ) then
    raise exception 'invalid participant';
  end if;

  v_date := coalesce(p_expense_date, (timezone('utc', now()))::date);

  insert into public.expenses (group_id, paid_by_user_id, amount, currency, title, expense_date, split_mode)
  values (p_group_id, auth.uid(), p_amount, 'ILS', trim(p_title), v_date, 'equal')
  returning id into v_expense_id;

  each_share := trunc(p_amount * 100 / n) / 100;
  last_share := round(p_amount - each_share * (n - 1), 2);

  for idx in 1..n loop
    if idx < n then
      insert into public.expense_shares (expense_id, user_id, share_amount)
      values (v_expense_id, v_ids[idx], each_share);
    else
      insert into public.expense_shares (expense_id, user_id, share_amount)
      values (v_expense_id, v_ids[idx], last_share);
    end if;
  end loop;

  return v_expense_id;
end;
$$;

grant execute on function public.create_expense(uuid, text, numeric, uuid[], date) to authenticated;
