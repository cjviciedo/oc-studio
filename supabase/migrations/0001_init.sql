-- OC Studio: initial schema
-- Run in the Supabase SQL editor (or `supabase db push`).

create extension if not exists vector;

-- ---------- profiles (one per auth user) ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (char_length(username) between 3 and 30),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username', ''), 'user_' || substr(new.id::text, 1, 8))
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- universes ----------
create table public.universes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

-- ---------- characters ----------
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade default auth.uid(),
  universe_id uuid references public.universes on delete set null,
  main_image_id uuid,
  name text not null check (char_length(name) between 1 and 120),
  pronouns text,
  age text,
  role text,
  backstory text,
  personality text,
  voice text,
  wants text,
  fears text,
  palette jsonb,
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- images (files live in the storage bucket "character-images") ----------
create table public.images (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters on delete cascade,
  path text not null unique,              -- storage path: <owner_id>/<uuid>.<ext>
  kind text not null default 'art' check (kind in ('art', 'commission', 'picrew', 'face_claim', 'reference')),
  credit text,
  palette jsonb,
  embedding vector(512),                  -- filled later by the ML service (never for face claims)
  created_at timestamptz not null default now()
);

alter table public.characters
  add constraint characters_main_image_fk
  foreign key (main_image_id) references public.images on delete set null;

create index images_embedding_idx on public.images using hnsw (embedding vector_cosine_ops);

-- ---------- custom fields & tags ----------
create table public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters on delete cascade,
  label text not null,
  value text,
  sort_order int not null default 0
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade default auth.uid(),
  name text not null,
  unique (owner_id, name)
);

create table public.character_tags (
  character_id uuid not null references public.characters on delete cascade,
  tag_id uuid not null references public.tags on delete cascade,
  primary key (character_id, tag_id)
);

-- ---------- relationships ----------
create table public.relationships (
  id uuid primary key default gen_random_uuid(),
  from_character_id uuid not null references public.characters on delete cascade,
  to_character_id uuid not null references public.characters on delete cascade,
  type text not null check (type in ('family', 'friend', 'romance', 'rival', 'other')),
  label text,
  is_family_parent boolean not null default false,  -- true: "from" is a parent of "to" (for the family tree)
  notes text,
  check (from_character_id <> to_character_id)
);

create table public.relationship_phases (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships on delete cascade,
  story_point text not null,
  status text not null,
  sort_order int not null default 0
);

-- ---------- boards & pins ----------
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade default auth.uid(),
  universe_id uuid references public.universes on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  description text,
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  created_at timestamptz not null default now()
);

create table public.pins (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards on delete cascade,
  kind text not null check (kind in ('character', 'image', 'note', 'palette', 'link')),
  character_id uuid references public.characters on delete cascade,
  image_path text,        -- uploaded to storage bucket "pin-images"
  image_url text,         -- external photo (e.g. from a photo API)
  note_text text,
  palette jsonb,
  link_url text,
  source_credit text,
  caption text,
  embedding vector(512),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- ML feedback & moderation ----------
create table public.suggestion_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  character_id uuid not null references public.characters on delete cascade,
  photo_ref text not null,
  liked boolean not null,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles on delete set null default auth.uid(),
  target_type text not null check (target_type in ('character', 'board', 'pin', 'image')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'removed')),
  created_at timestamptz not null default now()
);

-- ---------- helper functions for security rules ----------
create or replace function public.can_read_character(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from characters c where c.id = cid and (c.owner_id = auth.uid() or c.visibility = 'public'));
$$;

create or replace function public.owns_character(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from characters c where c.id = cid and c.owner_id = auth.uid());
$$;

create or replace function public.can_read_board(bid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from boards b where b.id = bid and (b.owner_id = auth.uid() or b.visibility = 'public'));
$$;

create or replace function public.owns_board(bid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from boards b where b.id = bid and b.owner_id = auth.uid());
$$;

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.universes enable row level security;
alter table public.characters enable row level security;
alter table public.images enable row level security;
alter table public.custom_fields enable row level security;
alter table public.tags enable row level security;
alter table public.character_tags enable row level security;
alter table public.relationships enable row level security;
alter table public.relationship_phases enable row level security;
alter table public.boards enable row level security;
alter table public.pins enable row level security;
alter table public.suggestion_feedback enable row level security;
alter table public.reports enable row level security;

create policy "profiles are readable" on public.profiles for select using (true);
create policy "update own profile" on public.profiles for update using (id = auth.uid());

create policy "own universes" on public.universes for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "read characters" on public.characters for select using (owner_id = auth.uid() or visibility = 'public');
create policy "insert own characters" on public.characters for insert with check (owner_id = auth.uid());
create policy "update own characters" on public.characters for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own characters" on public.characters for delete using (owner_id = auth.uid());

create policy "read images" on public.images for select using (public.can_read_character(character_id));
create policy "write images" on public.images for all using (public.owns_character(character_id)) with check (public.owns_character(character_id));

create policy "read fields" on public.custom_fields for select using (public.can_read_character(character_id));
create policy "write fields" on public.custom_fields for all using (public.owns_character(character_id)) with check (public.owns_character(character_id));

create policy "read tags" on public.tags for select using (true);
create policy "write own tags" on public.tags for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "read character tags" on public.character_tags for select using (public.can_read_character(character_id));
create policy "write character tags" on public.character_tags for all using (public.owns_character(character_id)) with check (public.owns_character(character_id));

create policy "read relationships" on public.relationships for select
  using (public.can_read_character(from_character_id) and public.can_read_character(to_character_id));
create policy "write relationships" on public.relationships for all
  using (public.owns_character(from_character_id) and public.owns_character(to_character_id))
  with check (public.owns_character(from_character_id) and public.owns_character(to_character_id));

create policy "read phases" on public.relationship_phases for select
  using (exists (select 1 from public.relationships r where r.id = relationship_id
    and public.can_read_character(r.from_character_id) and public.can_read_character(r.to_character_id)));
create policy "write phases" on public.relationship_phases for all
  using (exists (select 1 from public.relationships r where r.id = relationship_id and public.owns_character(r.from_character_id)))
  with check (exists (select 1 from public.relationships r where r.id = relationship_id and public.owns_character(r.from_character_id)));

create policy "read boards" on public.boards for select using (owner_id = auth.uid() or visibility = 'public');
create policy "write own boards" on public.boards for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "read pins" on public.pins for select using (public.can_read_board(board_id));
create policy "write pins" on public.pins for all using (public.owns_board(board_id)) with check (public.owns_board(board_id));

create policy "own feedback" on public.suggestion_feedback for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "file reports" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "see own reports" on public.reports for select using (reporter_id = auth.uid());
-- Moderators review reports in the Supabase dashboard (service role bypasses RLS).

-- ---------- storage buckets (private; the app uses signed URLs) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('character-images', 'character-images', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('pin-images', 'pin-images', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

-- Files go in a folder named after the uploader's user id.
create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('character-images', 'pin-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id in ('character-images', 'pin-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read character images" on storage.objects for select
  using (bucket_id = 'character-images' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.images i join public.characters c on c.id = i.character_id
               where i.path = storage.objects.name and c.visibility = 'public')));
create policy "read pin images" on storage.objects for select
  using (bucket_id = 'pin-images' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.pins p join public.boards b on b.id = p.board_id
               where p.image_path = storage.objects.name and b.visibility = 'public')));
