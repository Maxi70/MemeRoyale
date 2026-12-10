-- =====================================================================
-- MEME ROYALE — initial schema
-- Tables, constraints, Row Level Security, game RPCs and Realtime.
--
-- Design principles
--  * Clients authenticate with Supabase Anonymous Auth (role "authenticated").
--  * Clients can only SELECT (filtered by RLS). Every write goes through
--    SECURITY DEFINER functions that validate auth.uid(), membership,
--    phase and deadlines. Scores are never written by the browser.
--  * Phase transitions lock the affected rows (SELECT ... FOR UPDATE), so
--    concurrent calls are serialized and every round awards points once.
--  * Authors and vote totals stay hidden until a round reaches "results".
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

create table public.challenges (
  id          integer generated always as identity primary key,
  category    text not null,
  prompt_text text not null unique check (char_length(prompt_text) between 10 and 200)
);

create table public.rooms (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  host_user_id    uuid not null references auth.users (id) on delete cascade,
  status          text not null default 'open'
                  check (status in ('open', 'playing', 'finished')),
  phase           text not null default 'lobby'
                  check (phase in ('lobby', 'creating', 'voting', 'results', 'finished')),
  current_round   integer not null default 0 check (current_round >= 0),
  total_rounds    integer not null default 3 check (total_rounds between 1 and 10),
  create_seconds  integer not null default 60 check (create_seconds between 15 and 300),
  vote_seconds    integer not null default 30 check (vote_seconds between 10 and 120),
  max_players     integer not null default 20 check (max_players between 2 and 20),
  phase_deadline  timestamptz,
  created_at      timestamptz not null default now(),
  finished_at     timestamptz
);

create table public.room_players (
  id               uuid primary key default gen_random_uuid(),
  room_id          uuid not null references public.rooms (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  nickname         text not null check (char_length(nickname) between 2 and 20),
  avatar_color     text not null default '#8B5CF6',
  score            integer not null default 0,
  memes_submitted  integer not null default 0,
  votes_received   integer not null default 0,
  rounds_won       integer not null default 0,
  joined_at        timestamptz not null default now(),
  constraint room_players_room_user_key unique (room_id, user_id)
);

-- Nicknames are unique per room, ignoring case.
create unique index room_players_room_nickname_ci_key
  on public.room_players (room_id, lower(nickname));

create table public.rounds (
  id                 uuid primary key default gen_random_uuid(),
  room_id            uuid not null references public.rooms (id) on delete cascade,
  round_number       integer not null check (round_number >= 1),
  challenge_id       integer references public.challenges (id) on delete set null,
  prompt_text        text not null,
  phase              text not null default 'creating'
                     check (phase in ('creating', 'voting', 'results')),
  deadline           timestamptz,
  submissions_count  integer not null default 0,
  votes_count        integer not null default 0,
  points_awarded     boolean not null default false,
  created_at         timestamptz not null default now(),
  constraint rounds_room_round_number_key unique (room_id, round_number)
);

create table public.memes (
  id              uuid primary key default gen_random_uuid(),
  room_id         uuid not null references public.rooms (id) on delete cascade,
  round_id        uuid not null references public.rounds (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  template_key    text not null check (template_key in (
                    'panic-dev', 'coffee-overload', 'confused-error', 'tiny-bug-chaos',
                    'server-fire', 'unexpected-win', 'task-mountain', 'mystery-warning')),
  top_caption     text not null default '' check (char_length(top_caption) <= 100),
  bottom_caption  text not null default '' check (char_length(bottom_caption) <= 100),
  vote_count      integer not null default 0,
  points          integer not null default 0,
  is_winner       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint memes_round_user_key unique (round_id, user_id),
  -- lets votes reference (meme, round) so a vote can only target a meme of its own round
  constraint memes_id_round_key unique (id, round_id),
  constraint memes_caption_not_empty check (
    char_length(btrim(top_caption)) + char_length(btrim(bottom_caption)) > 0)
);

create table public.votes (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references public.rooms (id) on delete cascade,
  round_id    uuid not null references public.rounds (id) on delete cascade,
  meme_id     uuid not null,
  voter_id    uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint votes_round_voter_key unique (round_id, voter_id),
  constraint votes_meme_same_round_fkey foreign key (meme_id, round_id)
    references public.memes (id, round_id) on delete cascade
);

-- ---------------------------------------------------------------------
-- 2. INDEXES
-- (rooms.code, room_players(room_id,…), rounds(room_id,…) and
--  memes(round_id,…) are already covered by their unique constraints.)
-- ---------------------------------------------------------------------

create index room_players_user_id_idx on public.room_players (user_id);
create index rounds_room_id_idx       on public.rounds (room_id);
create index memes_room_id_idx        on public.memes (room_id);
create index memes_user_id_idx        on public.memes (user_id);
create index votes_round_id_idx       on public.votes (round_id);
create index votes_meme_id_idx        on public.votes (meme_id);
create index votes_room_id_idx        on public.votes (room_id);

-- ---------------------------------------------------------------------
-- 3. INTEGRITY TRIGGERS
-- ---------------------------------------------------------------------

create or replace function public.tg_prevent_self_vote()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.memes m
             where m.id = new.meme_id and m.user_id = new.voter_id) then
    raise exception 'Nice try. You cannot vote for your own meme.'
      using errcode = 'P0001', hint = 'SELF_VOTE';
  end if;
  return new;
end;
$$;

create trigger votes_prevent_self_vote
  before insert or update on public.votes
  for each row execute function public.tg_prevent_self_vote();

-- Scores and stats can only be changed by the game functions (which run as
-- the table owner). Any other role trying to touch them gets rejected, even
-- if a future policy or grant accidentally allowed UPDATE.
create or replace function public.tg_protect_player_stats()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and (new.score is distinct from old.score
          or new.memes_submitted is distinct from old.memes_submitted
          or new.votes_received is distinct from old.votes_received
          or new.rounds_won is distinct from old.rounds_won) then
    raise exception 'Scores can only be changed by the game server.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger room_players_protect_stats
  before update on public.room_players
  for each row execute function public.tg_protect_player_stats();

-- ---------------------------------------------------------------------
-- 4. HELPERS
-- ---------------------------------------------------------------------

-- SECURITY DEFINER so RLS policies can use it without recursing into
-- room_players' own policy.
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_players rp
    where rp.room_id = p_room_id
      and rp.user_id = (select auth.uid())
  );
$$;

-- Internal: current user id or error.
create or replace function public._require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You need a session to play. Refresh the page and try again.'
      using errcode = '28000', hint = 'NOT_AUTHENTICATED';
  end if;
  return v_uid;
end;
$$;

-- Internal: normalize + validate a nickname.
create or replace function public._clean_nickname(p_nickname text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := regexp_replace(btrim(coalesce(p_nickname, '')), '\s+', ' ', 'g');
begin
  if char_length(v) < 2 or char_length(v) > 20 then
    raise exception 'Your nickname must be between 2 and 20 characters.'
      using errcode = 'P0001', hint = 'INVALID_NICKNAME';
  end if;
  if v ~ '[[:cntrl:]<>]' then
    raise exception 'Your nickname contains characters we do not allow.'
      using errcode = 'P0001', hint = 'INVALID_NICKNAME';
  end if;
  return v;
end;
$$;

-- Internal: pick a challenge not yet used in this room and create a round.
create or replace function public._create_round(p_room public.rooms, p_round_number integer)
returns public.rounds
language plpgsql
set search_path = ''
as $$
declare
  v_challenge public.challenges;
  v_round public.rounds;
begin
  select c.* into v_challenge
  from public.challenges c
  where not exists (select 1 from public.rounds r
                    where r.room_id = p_room.id and r.challenge_id = c.id)
  order by random()
  limit 1;

  if v_challenge.id is null then
    select c.* into v_challenge from public.challenges c order by random() limit 1;
  end if;

  insert into public.rounds (room_id, round_number, challenge_id, prompt_text, phase, deadline)
  values (p_room.id, p_round_number, v_challenge.id,
          coalesce(v_challenge.prompt_text, 'When the challenge list is empty and you still need a meme.'),
          'creating', now() + make_interval(secs => p_room.create_seconds))
  returning * into v_round;

  return v_round;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. PUBLIC RPCs (callable by authenticated users)
-- ---------------------------------------------------------------------

-- Server clock, so every browser can correct its own clock skew.
create or replace function public.server_now()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now(); $$;

-- Public, anonymous-safe peek at a room code (no member data exposed).
create or replace function public.peek_room(p_code text)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_room public.rooms;
  v_count integer;
  v_uid uuid := auth.uid();
begin
  select * into v_room from public.rooms where code = upper(btrim(coalesce(p_code, '')));
  if v_room.id is null then
    return json_build_object('exists', false);
  end if;
  select count(*) into v_count from public.room_players where room_id = v_room.id;
  return json_build_object(
    'exists', true,
    'phase', v_room.phase,
    'player_count', v_count,
    'max_players', v_room.max_players,
    'is_member', exists (select 1 from public.room_players
                         where room_id = v_room.id and user_id = v_uid)
  );
end;
$$;

-- Fun numbers for the landing page.
create or replace function public.public_stats()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'games',   (select count(*) from public.rooms where status <> 'open'),
    'players', (select count(*) from public.room_players),
    'memes',   (select count(*) from public.memes),
    'votes',   (select count(*) from public.votes)
  );
$$;

create or replace function public.create_room(
  p_nickname       text,
  p_total_rounds   integer default 3,
  p_create_seconds integer default 60,
  p_vote_seconds   integer default 30
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := public._require_uid();
  v_nickname text := public._clean_nickname(p_nickname);
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code     text;
  v_room     public.rooms;
  v_attempt  integer := 0;
begin
  if p_total_rounds not between 1 and 10
     or p_create_seconds not between 15 and 300
     or p_vote_seconds not between 10 and 120 then
    raise exception 'Invalid game settings.' using errcode = 'P0001', hint = 'INVALID_SETTINGS';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.rooms (code, host_user_id, total_rounds, create_seconds, vote_seconds)
      values (v_code, v_uid, p_total_rounds, p_create_seconds, p_vote_seconds)
      returning * into v_room;
      exit;
    exception when unique_violation then
      if v_attempt >= 20 then
        raise exception 'Could not generate a room code. Try again.' using errcode = 'P0001';
      end if;
    end;
  end loop;

  insert into public.room_players (room_id, user_id, nickname, avatar_color)
  values (v_room.id, v_uid, v_nickname, '#A855F7');

  return v_room;
end;
$$;

create or replace function public.join_room(p_code text, p_nickname text)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := public._require_uid();
  v_nickname text := public._clean_nickname(p_nickname);
  v_room     public.rooms;
  v_count    integer;
  v_colors   constant text[] := array['#8B5CF6','#22D3EE','#A3E635','#F472B6','#FACC15',
                                      '#FB923C','#34D399','#60A5FA','#E879F9','#F87171'];
begin
  -- Lock the room row: serializes concurrent joins (capacity) and start_game.
  select * into v_room from public.rooms
  where code = upper(btrim(coalesce(p_code, '')))
  for update;

  if v_room.id is null then
    raise exception 'Room not found. Double-check the 6-character code.'
      using errcode = 'P0001', hint = 'ROOM_NOT_FOUND';
  end if;

  -- Already in the room? Treat as a reconnect.
  if exists (select 1 from public.room_players where room_id = v_room.id and user_id = v_uid) then
    return v_room;
  end if;

  if v_room.phase <> 'lobby' then
    raise exception 'This game already started. Ask for the next one!'
      using errcode = 'P0001', hint = 'GAME_STARTED';
  end if;

  select count(*) into v_count from public.room_players where room_id = v_room.id;
  if v_count >= v_room.max_players then
    raise exception 'This room is full (% players max).', v_room.max_players
      using errcode = 'P0001', hint = 'ROOM_FULL';
  end if;

  if exists (select 1 from public.room_players
             where room_id = v_room.id and lower(nickname) = lower(v_nickname)) then
    raise exception 'The nickname "%" is already taken in this room.', v_nickname
      using errcode = 'P0001', hint = 'NICKNAME_TAKEN';
  end if;

  insert into public.room_players (room_id, user_id, nickname, avatar_color)
  values (v_room.id, v_uid, v_nickname, v_colors[1 + (v_count % array_length(v_colors, 1))]);

  return v_room;
exception
  when unique_violation then
    raise exception 'That nickname was just taken. Pick another one.'
      using errcode = 'P0001', hint = 'NICKNAME_TAKEN';
end;
$$;

create or replace function public.leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public._require_uid();
  v_room public.rooms;
  v_next uuid;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if v_room.id is null then
    return;
  end if;
  if v_room.phase <> 'lobby' then
    raise exception 'You can only leave from the lobby. The game keeps your seat.'
      using errcode = 'P0001', hint = 'GAME_STARTED';
  end if;

  delete from public.room_players where room_id = p_room_id and user_id = v_uid;

  if v_room.host_user_id = v_uid then
    select user_id into v_next from public.room_players
    where room_id = p_room_id order by joined_at limit 1;
    if v_next is null then
      delete from public.rooms where id = p_room_id;
    else
      update public.rooms set host_user_id = v_next where id = p_room_id;
    end if;
  end if;
end;
$$;

create or replace function public.start_game(p_room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public._require_uid();
  v_room  public.rooms;
  v_count integer;
  v_round public.rounds;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if v_room.id is null then
    raise exception 'Room not found.' using errcode = 'P0001', hint = 'ROOM_NOT_FOUND';
  end if;
  if v_room.host_user_id <> v_uid then
    raise exception 'Only the host can start the game.' using errcode = '42501', hint = 'NOT_HOST';
  end if;
  if v_room.phase <> 'lobby' then
    return v_room; -- already started: idempotent
  end if;

  select count(*) into v_count from public.room_players where room_id = p_room_id;
  if v_count < 2 then
    raise exception 'You need at least 2 players to start. Share the code!'
      using errcode = 'P0001', hint = 'NOT_ENOUGH_PLAYERS';
  end if;

  v_round := public._create_round(v_room, 1);

  update public.rooms
  set status = 'playing', phase = 'creating', current_round = 1,
      phase_deadline = v_round.deadline, finished_at = null
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function public.submit_meme(
  p_round_id       uuid,
  p_template_key   text,
  p_top_caption    text,
  p_bottom_caption text
)
returns public.memes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := public._require_uid();
  v_round    public.rounds;
  v_top      text := btrim(coalesce(p_top_caption, ''));
  v_bottom   text := btrim(coalesce(p_bottom_caption, ''));
  v_meme     public.memes;
  v_inserted boolean;
begin
  -- Lock the round so a submission can never sneak in after voting starts.
  select * into v_round from public.rounds where id = p_round_id for update;
  if v_round.id is null or not public.is_room_member(v_round.room_id) then
    raise exception 'Round not found.' using errcode = 'P0001', hint = 'ROUND_NOT_FOUND';
  end if;
  if v_round.phase <> 'creating' then
    raise exception 'Too late! Voting already started.' using errcode = 'P0001', hint = 'PHASE_CLOSED';
  end if;
  if now() > v_round.deadline + interval '3 seconds' then
    raise exception 'Time is up! The arena gates are closed.' using errcode = 'P0001', hint = 'DEADLINE_PASSED';
  end if;
  if p_template_key not in ('panic-dev', 'coffee-overload', 'confused-error', 'tiny-bug-chaos',
                            'server-fire', 'unexpected-win', 'task-mountain', 'mystery-warning') then
    raise exception 'Unknown meme template.' using errcode = 'P0001', hint = 'INVALID_TEMPLATE';
  end if;
  if char_length(v_top) > 100 or char_length(v_bottom) > 100 then
    raise exception 'Captions can be 100 characters max.' using errcode = 'P0001', hint = 'CAPTION_TOO_LONG';
  end if;
  if char_length(v_top) + char_length(v_bottom) = 0 then
    raise exception 'Write at least one caption. Silence is not a meme.' using errcode = 'P0001', hint = 'EMPTY_CAPTION';
  end if;

  -- Safe without a race: the round row is locked above.
  v_inserted := not exists (select 1 from public.memes
                            where round_id = v_round.id and user_id = v_uid);

  insert into public.memes (room_id, round_id, user_id, template_key, top_caption, bottom_caption)
  values (v_round.room_id, v_round.id, v_uid, p_template_key, v_top, v_bottom)
  on conflict (round_id, user_id) do update
    set template_key = excluded.template_key,
        top_caption = excluded.top_caption,
        bottom_caption = excluded.bottom_caption,
        updated_at = now()
  returning * into v_meme;

  if v_inserted then
    update public.rounds set submissions_count = submissions_count + 1 where id = v_round.id;
  end if;

  return v_meme;
end;
$$;

create or replace function public.start_voting(p_round_id uuid)
returns public.rounds
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public._require_uid();
  v_round public.rounds;
  v_room  public.rooms;
begin
  select * into v_round from public.rounds where id = p_round_id for update;
  if v_round.id is null or not public.is_room_member(v_round.room_id) then
    raise exception 'Round not found.' using errcode = 'P0001', hint = 'ROUND_NOT_FOUND';
  end if;
  select * into v_room from public.rooms where id = v_round.room_id for update;

  if v_round.phase <> 'creating' or v_room.current_round <> v_round.round_number then
    return v_round; -- someone else already moved on: idempotent
  end if;

  -- The host can open voting early; anyone can once the deadline passed
  -- (keeps the game alive if the host's tab goes to sleep).
  if v_room.host_user_id <> v_uid and now() < v_round.deadline then
    raise exception 'Only the host can start voting early.' using errcode = '42501', hint = 'NOT_HOST';
  end if;

  if v_round.submissions_count = 0 then
    -- Nobody submitted: skip straight to results, no points.
    update public.rounds
    set phase = 'results', deadline = null, points_awarded = true
    where id = v_round.id returning * into v_round;
    update public.rooms set phase = 'results', phase_deadline = null where id = v_room.id;
    return v_round;
  end if;

  update public.rounds
  set phase = 'voting', deadline = now() + make_interval(secs => v_room.vote_seconds)
  where id = v_round.id
  returning * into v_round;

  update public.rooms set phase = 'voting', phase_deadline = v_round.deadline where id = v_room.id;

  return v_round;
end;
$$;

-- Anonymous list of the memes to vote on (authors hidden, own meme flagged).
create or replace function public.get_voting_memes(p_round_id uuid)
returns table (
  id             uuid,
  template_key   text,
  top_caption    text,
  bottom_caption text,
  is_mine        boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public._require_uid();
  v_round public.rounds;
begin
  select * into v_round from public.rounds r where r.id = p_round_id;
  if v_round.id is null or not public.is_room_member(v_round.room_id) then
    raise exception 'Round not found.' using errcode = 'P0001', hint = 'ROUND_NOT_FOUND';
  end if;
  if v_round.phase = 'creating' then
    return; -- no peeking while people are still cooking
  end if;
  return query
    select m.id, m.template_key, m.top_caption, m.bottom_caption, (m.user_id = v_uid)
    from public.memes m
    where m.round_id = p_round_id
    order by m.created_at;
end;
$$;

create or replace function public.cast_vote(p_round_id uuid, p_meme_id uuid)
returns public.votes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public._require_uid();
  v_round public.rounds;
  v_meme  public.memes;
  v_vote  public.votes;
begin
  select * into v_round from public.rounds where id = p_round_id for update;
  if v_round.id is null or not public.is_room_member(v_round.room_id) then
    raise exception 'Round not found.' using errcode = 'P0001', hint = 'ROUND_NOT_FOUND';
  end if;
  if v_round.phase <> 'voting' then
    raise exception 'Voting is closed for this round.' using errcode = 'P0001', hint = 'PHASE_CLOSED';
  end if;
  if now() > v_round.deadline + interval '3 seconds' then
    raise exception 'Time is up! Voting is closed.' using errcode = 'P0001', hint = 'DEADLINE_PASSED';
  end if;

  select * into v_meme from public.memes where id = p_meme_id and round_id = p_round_id;
  if v_meme.id is null then
    raise exception 'That meme is not part of this round.' using errcode = 'P0001', hint = 'MEME_NOT_FOUND';
  end if;
  if v_meme.user_id = v_uid then
    raise exception 'Nice try. You cannot vote for your own meme.' using errcode = 'P0001', hint = 'SELF_VOTE';
  end if;
  if exists (select 1 from public.votes where round_id = p_round_id and voter_id = v_uid) then
    raise exception 'You already voted this round.' using errcode = 'P0001', hint = 'ALREADY_VOTED';
  end if;

  insert into public.votes (room_id, round_id, meme_id, voter_id)
  values (v_round.room_id, p_round_id, p_meme_id, v_uid)
  returning * into v_vote;

  update public.rounds set votes_count = votes_count + 1 where id = p_round_id;

  return v_vote;
end;
$$;

create or replace function public.finish_round(p_round_id uuid)
returns public.rounds
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := public._require_uid();
  v_round    public.rounds;
  v_room     public.rooms;
  v_players  integer;
  v_eligible integer;
  v_max      integer;
begin
  -- Row lock = only one caller can ever award this round's points.
  select * into v_round from public.rounds where id = p_round_id for update;
  if v_round.id is null or not public.is_room_member(v_round.room_id) then
    raise exception 'Round not found.' using errcode = 'P0001', hint = 'ROUND_NOT_FOUND';
  end if;
  select * into v_room from public.rooms where id = v_round.room_id for update;

  if v_round.points_awarded or v_round.phase = 'results' then
    return v_round; -- already finished: idempotent, no double points
  end if;
  if v_round.phase <> 'voting' then
    raise exception 'Voting has not started yet.' using errcode = 'P0001', hint = 'WRONG_PHASE';
  end if;

  select count(*) into v_players from public.room_players where room_id = v_round.room_id;
  -- Everyone can vote when 2+ memes exist; with a single meme its author can't.
  v_eligible := case when v_round.submissions_count >= 2 then v_players
                     when v_round.submissions_count = 1 then v_players - 1
                     else 0 end;

  if v_room.host_user_id <> v_uid
     and now() < v_round.deadline
     and v_round.votes_count < v_eligible then
    raise exception 'Only the host can close voting early.' using errcode = '42501', hint = 'NOT_HOST';
  end if;

  -- Tally: 25 points for a valid meme + 100 per vote received.
  update public.memes m
  set vote_count = t.votes,
      points = 25 + 100 * t.votes
  from (
    select m2.id, count(v.id)::int as votes
    from public.memes m2
    left join public.votes v on v.meme_id = m2.id
    where m2.round_id = p_round_id
    group by m2.id
  ) t
  where m.id = t.id;

  select max(vote_count) into v_max from public.memes where round_id = p_round_id;
  if coalesce(v_max, 0) > 0 then
    update public.memes set is_winner = (vote_count = v_max) where round_id = p_round_id;
  end if;

  update public.room_players rp
  set score = rp.score + m.points,
      memes_submitted = rp.memes_submitted + 1,
      votes_received = rp.votes_received + m.vote_count,
      rounds_won = rp.rounds_won + (case when m.is_winner then 1 else 0 end)
  from public.memes m
  where m.round_id = p_round_id
    and rp.room_id = v_round.room_id
    and rp.user_id = m.user_id;

  update public.rounds
  set phase = 'results', deadline = null, points_awarded = true
  where id = p_round_id
  returning * into v_round;

  update public.rooms set phase = 'results', phase_deadline = null where id = v_round.room_id;

  return v_round;
end;
$$;

create or replace function public.start_next_round(p_room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public._require_uid();
  v_room  public.rooms;
  v_round public.rounds;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if v_room.id is null then
    raise exception 'Room not found.' using errcode = 'P0001', hint = 'ROOM_NOT_FOUND';
  end if;
  if v_room.host_user_id <> v_uid then
    raise exception 'Only the host can start the next round.' using errcode = '42501', hint = 'NOT_HOST';
  end if;
  if v_room.phase <> 'results' then
    return v_room; -- already moved on: idempotent
  end if;

  if v_room.current_round >= v_room.total_rounds then
    update public.rooms
    set phase = 'finished', status = 'finished', phase_deadline = null, finished_at = now()
    where id = p_room_id
    returning * into v_room;
    return v_room;
  end if;

  v_round := public._create_round(v_room, v_room.current_round + 1);

  update public.rooms
  set phase = 'creating', current_round = v_round.round_number, phase_deadline = v_round.deadline
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

-- PLAY AGAIN: same room, same players, fresh scores.
create or replace function public.reset_room(p_room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public._require_uid();
  v_room public.rooms;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if v_room.id is null then
    raise exception 'Room not found.' using errcode = 'P0001', hint = 'ROOM_NOT_FOUND';
  end if;
  if v_room.host_user_id <> v_uid then
    raise exception 'Only the host can start a rematch.' using errcode = '42501', hint = 'NOT_HOST';
  end if;
  if v_room.phase = 'lobby' then
    return v_room;
  end if;
  if v_room.phase <> 'finished' then
    raise exception 'Finish the current game first.' using errcode = 'P0001', hint = 'WRONG_PHASE';
  end if;

  delete from public.rounds where room_id = p_room_id; -- cascades to memes and votes
  update public.room_players
  set score = 0, memes_submitted = 0, votes_received = 0, rounds_won = 0
  where room_id = p_room_id;
  update public.rooms
  set phase = 'lobby', status = 'open', current_round = 0,
      phase_deadline = null, finished_at = null
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. FUNCTION PRIVILEGES
-- Internal helpers: nobody but the owner. Public RPCs: authenticated only.
-- ---------------------------------------------------------------------

revoke all on function public._require_uid() from public, anon, authenticated;
revoke all on function public._clean_nickname(text) from public, anon, authenticated;
revoke all on function public._create_round(public.rooms, integer) from public, anon, authenticated;
revoke all on function public.tg_prevent_self_vote() from public, anon, authenticated;
revoke all on function public.tg_protect_player_stats() from public, anon, authenticated;

revoke all on function public.is_room_member(uuid) from public, anon;
revoke all on function public.server_now() from public, anon;
revoke all on function public.peek_room(text) from public, anon;
revoke all on function public.public_stats() from public, anon;
revoke all on function public.create_room(text, integer, integer, integer) from public, anon;
revoke all on function public.join_room(text, text) from public, anon;
revoke all on function public.leave_room(uuid) from public, anon;
revoke all on function public.start_game(uuid) from public, anon;
revoke all on function public.submit_meme(uuid, text, text, text) from public, anon;
revoke all on function public.start_voting(uuid) from public, anon;
revoke all on function public.get_voting_memes(uuid) from public, anon;
revoke all on function public.cast_vote(uuid, uuid) from public, anon;
revoke all on function public.finish_round(uuid) from public, anon;
revoke all on function public.start_next_round(uuid) from public, anon;
revoke all on function public.reset_room(uuid) from public, anon;

grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.server_now() to authenticated;
grant execute on function public.peek_room(text) to authenticated;
grant execute on function public.public_stats() to authenticated;
grant execute on function public.create_room(text, integer, integer, integer) to authenticated;
grant execute on function public.join_room(text, text) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
grant execute on function public.start_game(uuid) to authenticated;
grant execute on function public.submit_meme(uuid, text, text, text) to authenticated;
grant execute on function public.start_voting(uuid) to authenticated;
grant execute on function public.get_voting_memes(uuid) to authenticated;
grant execute on function public.cast_vote(uuid, uuid) to authenticated;
grant execute on function public.finish_round(uuid) to authenticated;
grant execute on function public.start_next_round(uuid) to authenticated;
grant execute on function public.reset_room(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- Read-only access for room members; no client-side writes at all.
-- ---------------------------------------------------------------------

alter table public.challenges   enable row level security;
alter table public.rooms        enable row level security;
alter table public.room_players enable row level security;
alter table public.rounds       enable row level security;
alter table public.memes        enable row level security;
alter table public.votes        enable row level security;

revoke all on public.challenges, public.rooms, public.room_players,
              public.rounds, public.memes, public.votes from anon, authenticated;
grant select on public.challenges, public.rooms, public.room_players,
                public.rounds, public.memes, public.votes to authenticated;

create policy "challenges are readable by players"
  on public.challenges for select to authenticated
  using (true);

create policy "room members can read their room"
  on public.rooms for select to authenticated
  using (public.is_room_member(id));

create policy "room members can read the player list"
  on public.room_players for select to authenticated
  using (public.is_room_member(room_id));

create policy "room members can read rounds"
  on public.rounds for select to authenticated
  using (public.is_room_member(room_id));

-- Your own meme always; everyone's (with authors) only once the round
-- reached results. During voting, memes are served anonymously by
-- get_voting_memes().
create policy "own memes, or all memes after results"
  on public.memes for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      public.is_room_member(room_id)
      and exists (select 1 from public.rounds r
                  where r.id = memes.round_id and r.phase = 'results')
    )
  );

create policy "own vote, or all votes after results"
  on public.votes for select to authenticated
  using (
    voter_id = (select auth.uid())
    or (
      public.is_room_member(room_id)
      and exists (select 1 from public.rounds r
                  where r.id = votes.round_id and r.phase = 'results')
    )
  );

-- ---------------------------------------------------------------------
-- 8. REALTIME (Postgres Changes)
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['rooms', 'room_players', 'rounds', 'memes', 'votes'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime'
                     and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. SEED: CHALLENGES
-- ---------------------------------------------------------------------

insert into public.challenges (category, prompt_text) values
  ('Production',  'When your code works in production but you have absolutely no idea why.'),
  ('Clients',     'When someone tells you that the requested change is just a small modification.'),
  ('Production',  'When you accidentally delete something important in production.'),
  ('AI',          'When you ask AI to fix one bug and it creates 15 more.'),
  ('Debugging',   'When you have been debugging for five hours and the solution is a missing semicolon.'),
  ('Clients',     'When your client says everything is perfect and then sends 47 modifications.'),
  ('Debugging',   'When it works on localhost but refuses to work anywhere else.'),
  ('Production',  'When you deploy on Friday afternoon.'),
  ('Developers',  'When your teammate says they will fix the bug tomorrow.'),
  ('Developers',  'When you finally understand somebody else''s undocumented code.'),
  ('Bugs',        'When your application works perfectly until someone watches you.'),
  ('Meetings',    'When your manager asks how long a tiny feature will take.'),
  ('AI',          'When the AI-generated code is longer than the entire project.'),
  ('Bugs',        'When you find a bug that has apparently been there for three years.'),
  ('Debugging',   'When you realize that the problem was a missing environment variable.'),
  ('Databases',   'When you run an UPDATE without a WHERE clause.'),
  ('Meetings',    'When the meeting that could have been an email lasts two hours.'),
  ('Projects',    'When the deadline was yesterday and the requirements arrived today.'),
  ('Developers',  'When you open a file you wrote six months ago and don''t recognize it.'),
  ('AI',          'When the AI confidently uses a library that does not exist.'),
  ('Databases',   'When the database backup you trusted turns out to be empty.'),
  ('Projects',    'When the "quick prototype" becomes the production system.'),
  ('Bugs',        'When you fix a bug and the tests start failing for a different reason.'),
  ('Meetings',    'When you are asked to "just share your screen" with 37 tabs open.'),
  ('Programming', 'When you copy code from the internet and it works on the first try.'),
  ('Programming', 'When you name a variable "temp" and it stays in the codebase for ten years.'),
  ('Clients',     'When the client wants it to "pop" more but can''t explain what that means.'),
  ('Production',  'When the server goes down during the live demo.')
on conflict (prompt_text) do nothing;
