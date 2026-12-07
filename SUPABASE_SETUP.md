# Supabase Setup Guide — THE FLOOR IS LAVA

Follow this step-by-step guide using the **Supabase website** (no terminal or CLI commands needed) to enable real-time online **Play With Friends** multiplayer.

---

## Step 1: Create or Open Your Supabase Project

1. Go to [https://supabase.com](https://supabase.com) and sign in.
2. Open your existing project (or click **New project**, choose a name like `the-floor-is-lava`, set a strong database password, select the region closest to you, and wait ~1–2 minutes for provisioning).

---

## Step 2: How to Open the Supabase SQL Editor

1. In your project's left sidebar, click **SQL Editor** (the icon that looks like `>_` or a page with `SQL`).
2. Click **+ New query** (or **New blank query**) to open an empty SQL editor tab.

---

## Step 3: Run the Complete SQL Code (Tables, Indexes, Triggers & RLS Policies)

Copy the **entire SQL block below**, paste it into the Supabase SQL Editor, and click the green **Run** button (or press `Ctrl + Enter` / `Cmd + Enter`).

> This single script creates all 4 required tables (`multiplayer_rooms`, `multiplayer_players`, `game_matches`, `player_game_states`), constraints, indexes, capacity triggers, Row Level Security (RLS) policies, and enables Supabase Realtime for all 4 tables.

```sql
-- ============================================================================
-- THE FLOOR IS LAVA - Complete Supabase Database, RLS & Realtime Setup Script
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.multiplayer_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code varchar(6) not null unique,
  host_player_id text not null,
  host_name text not null,
  difficulty text not null default 'medium',
  seed integer not null,
  status text not null default 'waiting',
  max_players integer not null default 2,
  winner_player_id text,
  winner_name text,
  loser_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  constraint chk_room_code_format check (room_code ~ '^[A-Z0-9]{6}$'),
  constraint chk_room_difficulty check (difficulty in ('easy', 'medium', 'hard')),
  constraint chk_room_status check (status in ('waiting', 'countdown', 'playing', 'finished', 'expired')),
  constraint chk_room_max_players check (max_players = 2)
);

create table if not exists public.multiplayer_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms(id) on delete cascade,
  player_id text not null,
  player_name text not null,
  character_id text not null default 'boy',
  role text not null,
  connection_status text not null default 'connected',
  is_ready boolean not null default true,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_player_role check (role in ('host', 'guest')),
  constraint chk_player_connection check (connection_status in ('connected', 'disconnected')),
  constraint uq_room_player unique (room_id, player_id),
  constraint uq_room_role unique (room_id, role)
);

create table if not exists public.game_matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms(id) on delete cascade,
  room_code varchar(6) not null,
  difficulty text not null,
  seed integer not null,
  status text not null default 'playing',
  winner_player_id text,
  winner_name text,
  loser_player_id text,
  loser_name text,
  winner_score integer not null default 0,
  winner_time real not null default 0,
  loser_score integer not null default 0,
  loser_time real not null default 0,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint chk_match_difficulty check (difficulty in ('easy', 'medium', 'hard')),
  constraint chk_match_status check (status in ('playing', 'finished', 'draw'))
);

create table if not exists public.player_game_states (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms(id) on delete cascade,
  match_id uuid references public.game_matches(id) on delete cascade,
  player_id text not null,
  player_name text not null,
  pos_x real not null default 0,
  pos_y real not null default 0,
  vel_x real not null default 0,
  vel_y real not null default 0,
  facing smallint not null default 1,
  grounded boolean not null default true,
  lava_y real not null default -2.2,
  score integer not null default 0,
  coins integer not null default 0,
  height_metres integer not null default 0,
  survival_time real not null default 0,
  has_shield boolean not null default false,
  extra_lives integer not null default 0,
  is_eliminated boolean not null default false,
  eliminated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_state_room_player unique (room_id, player_id)
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------

create index if not exists idx_rooms_code on public.multiplayer_rooms (room_code);
create index if not exists idx_rooms_status_expires on public.multiplayer_rooms (status, expires_at);
create index if not exists idx_players_room_id on public.multiplayer_players (room_id);
create index if not exists idx_players_player_id on public.multiplayer_players (player_id);
create index if not exists idx_matches_room_id on public.game_matches (room_id);
create index if not exists idx_states_room_id on public.player_game_states (room_id);
create index if not exists idx_states_match_id on public.player_game_states (match_id);

-- ----------------------------------------------------------------------------
-- 3. TRIGGERS & CAPACITY / TIMESTAMP HELPERS
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_rooms_updated_at on public.multiplayer_rooms;
create trigger trg_rooms_updated_at
  before update on public.multiplayer_rooms
  for each row execute function public.set_updated_at();

drop trigger if exists trg_players_updated_at on public.multiplayer_players;
create trigger trg_players_updated_at
  before update on public.multiplayer_players
  for each row execute function public.set_updated_at();

drop trigger if exists trg_matches_updated_at on public.game_matches;
create trigger trg_matches_updated_at
  before update on public.game_matches
  for each row execute function public.set_updated_at();

drop trigger if exists trg_states_updated_at on public.player_game_states;
create trigger trg_states_updated_at
  before update on public.player_game_states
  for each row execute function public.set_updated_at();

create or replace function public.enforce_room_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count integer;
  room_status text;
  room_expiry timestamptz;
begin
  select status, expires_at
    into room_status, room_expiry
    from public.multiplayer_rooms
   where id = new.room_id
   for update;

  if room_status is null then
    raise exception 'Room does not exist';
  end if;

  if room_expiry <= now() or room_status = 'expired' then
    raise exception 'Room has expired';
  end if;

  if room_status not in ('waiting', 'countdown') then
    raise exception 'Room is no longer accepting new players';
  end if;

  select count(*) into current_count
    from public.multiplayer_players
   where room_id = new.room_id;

  if current_count >= 2 then
    raise exception 'ROOM FULL';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_room_capacity on public.multiplayer_players;
create trigger trg_enforce_room_capacity
  before insert on public.multiplayer_players
  for each row execute function public.enforce_room_capacity();

-- ----------------------------------------------------------------------------
-- 4. SECURITY HELPER FUNCTIONS FOR ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

create or replace function public.current_player_id()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.headers', true)::jsonb ->> 'x-player-id', ''),
    ''
  );
$$;

create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.multiplayer_players mp
     where mp.room_id = p_room_id
       and mp.player_id = public.current_player_id()
  )
  or exists (
    select 1
      from public.multiplayer_rooms mr
     where mr.id = p_room_id
       and mr.host_player_id = public.current_player_id()
  );
$$;

create or replace function public.room_is_joinable(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.multiplayer_rooms mr
     where mr.id = p_room_id
       and mr.status = 'waiting'
       and mr.expires_at > now()
  )
  and (
    select count(*)
      from public.multiplayer_players mp
     where mp.room_id = p_room_id
  ) < 2;
$$;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) & POLICIES
-- ----------------------------------------------------------------------------

alter table public.multiplayer_rooms enable row level security;
alter table public.multiplayer_players enable row level security;
alter table public.game_matches enable row level security;
alter table public.player_game_states enable row level security;

drop policy if exists rooms_select_active on public.multiplayer_rooms;
drop policy if exists rooms_insert_host on public.multiplayer_rooms;
drop policy if exists rooms_update_members on public.multiplayer_rooms;

drop policy if exists players_select_room_or_waiting on public.multiplayer_players;
drop policy if exists players_insert_self on public.multiplayer_players;
drop policy if exists players_update_self on public.multiplayer_players;
drop policy if exists players_delete_self on public.multiplayer_players;

drop policy if exists matches_select_member on public.game_matches;
drop policy if exists matches_insert_member on public.game_matches;
drop policy if exists matches_update_member on public.game_matches;

drop policy if exists states_select_member on public.player_game_states;
drop policy if exists states_insert_self on public.player_game_states;
drop policy if exists states_update_self on public.player_game_states;

create policy rooms_select_active
  on public.multiplayer_rooms
  for select
  to anon, authenticated
  using (expires_at > now() or public.is_room_member(id));

create policy rooms_insert_host
  on public.multiplayer_rooms
  for insert
  to anon, authenticated
  with check (
    char_length(public.current_player_id()) >= 8
    and host_player_id = public.current_player_id()
    and char_length(trim(host_name)) between 1 and 24
  );

create policy rooms_update_members
  on public.multiplayer_rooms
  for update
  to anon, authenticated
  using (public.is_room_member(id))
  with check (public.is_room_member(id));

create policy players_select_room_or_waiting
  on public.multiplayer_players
  for select
  to anon, authenticated
  using (
    player_id = public.current_player_id()
    or public.is_room_member(room_id)
    or exists (
      select 1
        from public.multiplayer_rooms mr
       where mr.id = room_id
         and mr.status = 'waiting'
         and mr.expires_at > now()
    )
  );

create policy players_insert_self
  on public.multiplayer_players
  for insert
  to anon, authenticated
  with check (
    char_length(public.current_player_id()) >= 8
    and player_id = public.current_player_id()
    and char_length(trim(player_name)) between 1 and 24
    and public.room_is_joinable(room_id)
  );

create policy players_update_self
  on public.multiplayer_players
  for update
  to anon, authenticated
  using (player_id = public.current_player_id())
  with check (player_id = public.current_player_id());

create policy players_delete_self
  on public.multiplayer_players
  for delete
  to anon, authenticated
  using (player_id = public.current_player_id());

create policy matches_select_member
  on public.game_matches
  for select
  to anon, authenticated
  using (public.is_room_member(room_id));

create policy matches_insert_member
  on public.game_matches
  for insert
  to anon, authenticated
  with check (public.is_room_member(room_id));

create policy matches_update_member
  on public.game_matches
  for update
  to anon, authenticated
  using (public.is_room_member(room_id))
  with check (public.is_room_member(room_id));

create policy states_select_member
  on public.player_game_states
  for select
  to anon, authenticated
  using (public.is_room_member(room_id));

create policy states_insert_self
  on public.player_game_states
  for insert
  to anon, authenticated
  with check (
    player_id = public.current_player_id()
    and public.is_room_member(room_id)
  );

create policy states_update_self
  on public.player_game_states
  for update
  to anon, authenticated
  using (
    player_id = public.current_player_id()
    and public.is_room_member(room_id)
  )
  with check (
    player_id = public.current_player_id()
    and public.is_room_member(room_id)
  );

-- ----------------------------------------------------------------------------
-- 6. GRANTS & REALTIME PUBLICATION
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.multiplayer_rooms to anon, authenticated;
grant select, insert, update, delete on public.multiplayer_players to anon, authenticated;
grant select, insert, update, delete on public.game_matches to anon, authenticated;
grant select, insert, update, delete on public.player_game_states to anon, authenticated;

grant execute on function public.current_player_id() to anon, authenticated;
grant execute on function public.is_room_member(uuid) to anon, authenticated;
grant execute on function public.room_is_joinable(uuid) to anon, authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'multiplayer_rooms',
    'multiplayer_players',
    'game_matches',
    'player_game_states'
  ]
  loop
    if not exists (
      select 1
        from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;
```

You should see **`Success. No rows returned`** at the bottom of the SQL Editor.

---

## Step 4: Verify Realtime is Enabled in the Dashboard

The SQL script above already adds all 4 tables to `supabase_realtime`, and you can double-check in the dashboard:

1. In the left sidebar, click **Database** → **Publications** (or **Replication**).
2. Click **`supabase_realtime`**.
3. Make sure the toggles are **ON** for all 4 tables:
   - `multiplayer_rooms`
   - `multiplayer_players`
   - `game_matches`
   - `player_game_states`

---

## Step 5: Obtain Your Project URL

1. In the left sidebar, click **Project Settings** (the gear icon at the bottom).
2. Click **Data API** (or **API** under Configuration).
3. Copy the **Project URL** (it looks like `https://abcdefghijklmno.supabase.co`).
   - This value goes into `VITE_SUPABASE_URL`.

---

## Step 6: Obtain Your Publishable API Key (`anon` public key)

1. In the left sidebar, go to **Project Settings** → **API Keys** (or **API**).
2. Under **Publishable API Key** (or **Project API keys** → **`anon` `public`**), click **Copy**.
   - This value goes into `VITE_SUPABASE_ANON_KEY`.
   - **SECURITY WARNING:** Never copy or use the **Secret key** (`service_role`) in your `.env` file or Vercel frontend settings! Only use the public/publishable key.

---

## Step 7: Configure Environment Variables

### For Local Development (`npm run dev`):
1. In your project folder (`d:\THE-FLOOR-IS-LAVA`), create a new file named `.env` (next to `.env.example`).
2. Paste these two lines with your real values:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-OR-ANON-KEY
```

3. Save the file and restart `npm run dev` so Vite picks up the new environment variables.

### For Live Hosting on Vercel:
Follow [VERCEL_SETUP.md](./VERCEL_SETUP.md) to add the exact same two variables to your Vercel project and redeploy.
