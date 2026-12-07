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
    raise exception 'INVALID_ROOM_CODE';
  end if;

  if room_expiry <= now() or room_status = 'expired' then
    raise exception 'ROOM_EXPIRED';
  end if;

  if room_status not in ('waiting', 'countdown') then
    raise exception 'ROOM_FULL';
  end if;

  select count(*) into current_count
    from public.multiplayer_players
   where room_id = new.room_id;

  if current_count >= 2 then
    raise exception 'ROOM_FULL';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_room_capacity on public.multiplayer_players;
create trigger trg_enforce_room_capacity
  before insert on public.multiplayer_players
  for each row execute function public.enforce_room_capacity();

-- ----------------------------------------------------------------------------
-- 4. SECURE RPC FUNCTIONS (VALIDATION + OWNERSHIP + NO CUSTOM CORS HEADERS)
-- ----------------------------------------------------------------------------

create or replace function public.create_lava_room(
  p_room_code text,
  p_player_id text,
  p_player_name text,
  p_character_id text,
  p_difficulty text,
  p_seed integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_room_code, '')));
  v_name text := trim(coalesce(p_player_name, ''));
  v_room public.multiplayer_rooms%rowtype;
  v_player public.multiplayer_players%rowtype;
begin
  if char_length(coalesce(p_player_id, '')) < 8 then
    raise exception 'INVALID_PLAYER_ID';
  end if;
  if v_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'INVALID_ROOM_CODE';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 24 then
    raise exception 'INVALID_PLAYER_NAME';
  end if;

  delete from public.multiplayer_rooms
   where room_code = v_code
     and (expires_at <= now() or status in ('expired', 'finished'));

  insert into public.multiplayer_rooms (
    room_code, host_player_id, host_name, difficulty, seed, status, max_players
  )
  values (
    v_code, p_player_id, v_name, coalesce(nullif(p_difficulty, ''), 'medium'), p_seed, 'waiting', 2
  )
  returning * into v_room;

  insert into public.multiplayer_players (
    room_id, player_id, player_name, character_id, role, connection_status, is_ready
  )
  values (
    v_room.id, p_player_id, v_name, coalesce(nullif(p_character_id, ''), 'boy'), 'host', 'connected', true
  )
  returning * into v_player;

  return jsonb_build_object(
    'room', to_jsonb(v_room),
    'player', to_jsonb(v_player)
  );
end;
$$;

create or replace function public.join_lava_room(
  p_room_code text,
  p_player_id text,
  p_player_name text,
  p_character_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_room_code, '')));
  v_name text := trim(coalesce(p_player_name, ''));
  v_room public.multiplayer_rooms%rowtype;
  v_player public.multiplayer_players%rowtype;
  v_count integer;
begin
  if char_length(coalesce(p_player_id, '')) < 8 then
    raise exception 'INVALID_PLAYER_ID';
  end if;
  if v_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'INVALID_ROOM_CODE';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 24 then
    raise exception 'INVALID_PLAYER_NAME';
  end if;

  select * into v_room
    from public.multiplayer_rooms
   where room_code = v_code
   for update;

  if v_room.id is null then
    raise exception 'INVALID_ROOM_CODE';
  end if;

  if v_room.status = 'expired' or v_room.expires_at <= now() then
    raise exception 'ROOM_EXPIRED';
  end if;

  if exists (
    select 1 from public.multiplayer_players
     where room_id = v_room.id and player_id = p_player_id
  ) then
    raise exception 'ALREADY_IN_ROOM';
  end if;

  select count(*) into v_count
    from public.multiplayer_players
   where room_id = v_room.id;

  if v_count >= 2 or v_room.status <> 'waiting' then
    raise exception 'ROOM_FULL';
  end if;

  if exists (
    select 1 from public.multiplayer_players
     where room_id = v_room.id and lower(trim(player_name)) = lower(v_name)
  ) then
    raise exception 'DUPLICATE_NAME';
  end if;

  insert into public.multiplayer_players (
    room_id, player_id, player_name, character_id, role, connection_status, is_ready
  )
  values (
    v_room.id, p_player_id, v_name, coalesce(nullif(p_character_id, ''), 'girl'), 'guest', 'connected', true
  )
  returning * into v_player;

  return jsonb_build_object(
    'room', to_jsonb(v_room),
    'player', to_jsonb(v_player)
  );
end;
$$;

create or replace function public.start_lava_match(
  p_room_id uuid,
  p_player_id text,
  p_seed integer,
  p_difficulty text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.multiplayer_rooms%rowtype;
  v_match_id uuid;
begin
  select * into v_room
    from public.multiplayer_rooms
   where id = p_room_id
   for update;

  if v_room.id is null then
    raise exception 'INVALID_ROOM_CODE';
  end if;

  if not exists (
    select 1 from public.multiplayer_players
     where room_id = p_room_id and player_id = p_player_id
  ) then
    raise exception 'UNAUTHORIZED_ROOM_MEMBER';
  end if;

  update public.multiplayer_rooms
     set status = 'playing',
         seed = coalesce(p_seed, seed),
         difficulty = coalesce(nullif(p_difficulty, ''), difficulty),
         winner_player_id = null,
         winner_name = null,
         loser_name = null
   where id = p_room_id;

  insert into public.game_matches (
    room_id, room_code, difficulty, seed, status
  )
  values (
    p_room_id, v_room.room_code, coalesce(nullif(p_difficulty, ''), v_room.difficulty), coalesce(p_seed, v_room.seed), 'playing'
  )
  returning id into v_match_id;

  return v_match_id;
end;
$$;

create or replace function public.upsert_lava_state(
  p_room_id uuid,
  p_match_id uuid,
  p_player_id text,
  p_player_name text,
  p_pos_x real,
  p_pos_y real,
  p_vel_x real,
  p_vel_y real,
  p_facing smallint,
  p_grounded boolean,
  p_lava_y real,
  p_score integer,
  p_coins integer,
  p_height_metres integer,
  p_survival_time real,
  p_has_shield boolean,
  p_extra_lives integer,
  p_is_eliminated boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.multiplayer_players
     where room_id = p_room_id and player_id = p_player_id
  ) then
    raise exception 'UNAUTHORIZED_ROOM_MEMBER';
  end if;

  insert into public.player_game_states (
    room_id, match_id, player_id, player_name, pos_x, pos_y, vel_x, vel_y,
    facing, grounded, lava_y, score, coins, height_metres, survival_time,
    has_shield, extra_lives, is_eliminated, eliminated_at
  )
  values (
    p_room_id, p_match_id, p_player_id, p_player_name, p_pos_x, p_pos_y, p_vel_x, p_vel_y,
    p_facing, p_grounded, p_lava_y, p_score, p_coins, p_height_metres, p_survival_time,
    p_has_shield, p_extra_lives, p_is_eliminated,
    case when p_is_eliminated then now() else null end
  )
  on conflict (room_id, player_id)
  do update set
    match_id = excluded.match_id,
    player_name = excluded.player_name,
    pos_x = excluded.pos_x,
    pos_y = excluded.pos_y,
    vel_x = excluded.vel_x,
    vel_y = excluded.vel_y,
    facing = excluded.facing,
    grounded = excluded.grounded,
    lava_y = excluded.lava_y,
    score = excluded.score,
    coins = excluded.coins,
    height_metres = excluded.height_metres,
    survival_time = excluded.survival_time,
    has_shield = excluded.has_shield,
    extra_lives = excluded.extra_lives,
    is_eliminated = excluded.is_eliminated,
    eliminated_at = coalesce(public.player_game_states.eliminated_at, excluded.eliminated_at);
end;
$$;

create or replace function public.finish_lava_match(
  p_room_id uuid,
  p_match_id uuid,
  p_player_id text,
  p_status text,
  p_winner_name text,
  p_loser_name text,
  p_winner_score integer,
  p_winner_time real,
  p_loser_score integer,
  p_loser_time real
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.multiplayer_players
     where room_id = p_room_id and player_id = p_player_id
  ) then
    raise exception 'UNAUTHORIZED_ROOM_MEMBER';
  end if;

  if p_match_id is not null then
    update public.game_matches
       set status = case when p_status = 'draw' then 'draw' else 'finished' end,
           winner_name = p_winner_name,
           loser_name = p_loser_name,
           winner_score = coalesce(p_winner_score, 0),
           winner_time = coalesce(p_winner_time, 0),
           loser_score = coalesce(p_loser_score, 0),
           loser_time = coalesce(p_loser_time, 0),
           ended_at = now()
     where id = p_match_id
       and room_id = p_room_id;
  end if;

  update public.multiplayer_rooms
     set status = 'finished',
         winner_name = p_winner_name,
         loser_name = p_loser_name
   where id = p_room_id;
end;
$$;

create or replace function public.disconnect_lava_player(
  p_room_id uuid,
  p_player_id text,
  p_expire_if_waiting boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.multiplayer_players
     set connection_status = 'disconnected'
   where room_id = p_room_id
     and player_id = p_player_id;

  if p_expire_if_waiting then
    update public.multiplayer_rooms
       set status = 'expired'
     where id = p_room_id
       and host_player_id = p_player_id
       and status = 'waiting';
  end if;
end;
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
drop policy if exists players_select_active_room on public.multiplayer_players;
drop policy if exists players_insert_self on public.multiplayer_players;
drop policy if exists players_update_self on public.multiplayer_players;
drop policy if exists players_delete_self on public.multiplayer_players;

drop policy if exists matches_select_member on public.game_matches;
drop policy if exists matches_select_active_room on public.game_matches;
drop policy if exists matches_insert_member on public.game_matches;
drop policy if exists matches_update_member on public.game_matches;

drop policy if exists states_select_member on public.player_game_states;
drop policy if exists states_select_active_room on public.player_game_states;
drop policy if exists states_insert_self on public.player_game_states;
drop policy if exists states_update_self on public.player_game_states;

create policy rooms_select_active
  on public.multiplayer_rooms
  for select
  to anon, authenticated
  using (expires_at > now());

create policy players_select_active_room
  on public.multiplayer_players
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.multiplayer_rooms mr
       where mr.id = room_id and mr.expires_at > now()
    )
  );

create policy matches_select_active_room
  on public.game_matches
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.multiplayer_rooms mr
       where mr.id = room_id and mr.expires_at > now()
    )
  );

create policy states_select_active_room
  on public.player_game_states
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.multiplayer_rooms mr
       where mr.id = room_id and mr.expires_at > now()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. GRANTS & REALTIME PUBLICATION
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select on public.multiplayer_rooms to anon, authenticated;
grant select on public.multiplayer_players to anon, authenticated;
grant select on public.game_matches to anon, authenticated;
grant select on public.player_game_states to anon, authenticated;

grant execute on function public.create_lava_room(text, text, text, text, text, integer) to anon, authenticated;
grant execute on function public.join_lava_room(text, text, text, text) to anon, authenticated;
grant execute on function public.start_lava_match(uuid, text, integer, text) to anon, authenticated;
grant execute on function public.upsert_lava_state(uuid, uuid, text, text, real, real, real, real, smallint, boolean, real, integer, integer, integer, real, boolean, integer, boolean) to anon, authenticated;
grant execute on function public.finish_lava_match(uuid, uuid, text, text, text, text, integer, real, integer, real) to anon, authenticated;
grant execute on function public.disconnect_lava_player(uuid, text, boolean) to anon, authenticated;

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
