-- Run once in Supabase > SQL Editor. Safe to run more than once.
-- Adds:
--   * public_code on questions: the code students see (e.g. PWC-5NS)
--   * question_private: the hidden internal code (e.g. S19MA01Q1v1-1), parent past-paper
--     question, variant type and session. Only admins can read it.
--   * question_topics: links a question to one or more chapters
--   * question_assets: the question, mark scheme and worked solution images
--   * admins: accounts that can upload, edit and delete questions on the website
-- Then make yourself an admin (see the last lines).

-- ---------- Public code -------------------------------------------------
alter table public.questions add column if not exists public_code text;
create unique index if not exists questions_public_code_key on public.questions (public_code);

-- ---------- Admins ------------------------------------------------------
create table if not exists public.admins (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a where a.email = lower(auth.jwt() ->> 'email')
  )
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Hidden details (admins only) --------------------------------
create table if not exists public.question_private (
  question_id   uuid primary key references public.questions(id) on delete cascade,
  internal_code text not null unique,   -- e.g. S19MA01Q1v1-1
  parent_code   text,                   -- e.g. S19MA01Q1
  variant_type  text,                   -- e.g. "v1 (very similar)"
  session       text,                   -- e.g. "Summer 2019"
  notes         text,
  updated_at    timestamptz not null default now()
);
create index if not exists question_private_parent_idx on public.question_private (parent_code);
alter table public.question_private enable row level security;
revoke all on public.question_private from anon;

drop policy if exists "Admins manage private question details" on public.question_private;
create policy "Admins manage private question details" on public.question_private
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Chapters for each question (a question can have several) ---
create table if not exists public.question_topics (
  question_id uuid   not null references public.questions(id) on delete cascade,
  topic_id    bigint not null references public.topics(id) on delete cascade,
  primary key (question_id, topic_id)
);
create index if not exists question_topics_topic_idx on public.question_topics (topic_id);
alter table public.question_topics enable row level security;
revoke all on public.question_topics from anon;

-- Every question is linked to its main chapter (questions.topic_id) too.
insert into public.question_topics (question_id, topic_id)
select id, topic_id from public.questions
on conflict do nothing;

drop policy if exists "Harrow users can read question chapters" on public.question_topics;
create policy "Harrow users can read question chapters" on public.question_topics
  for select to authenticated using ((select public.is_allowed_user()));

drop policy if exists "Admins manage question chapters" on public.question_topics;
create policy "Admins manage question chapters" on public.question_topics
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Question counts per chapter now include every linked chapter.
create or replace view public.topic_question_counts with (security_invoker = true) as
  select qt.topic_id, count(*)::int as question_count
  from public.question_topics qt
  join public.questions q on q.id = qt.question_id
  where q.published
  group by qt.topic_id;

-- ---------- Question files (one row per page image) ---------------------
create table if not exists public.question_assets (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references public.questions(id) on delete cascade,
  kind         text not null check (kind in ('question', 'mark_scheme', 'solution')),
  page         int  not null default 1 check (page >= 1),
  storage_path text not null,           -- path in the "question-images" bucket
  width        int,
  height       int,
  created_at   timestamptz not null default now(),
  unique (question_id, kind, page)
);
create index if not exists question_assets_question_idx on public.question_assets (question_id);
alter table public.question_assets enable row level security;
revoke all on public.question_assets from anon;

drop policy if exists "Harrow users can read assets of published questions" on public.question_assets;
create policy "Harrow users can read assets of published questions" on public.question_assets
  for select to authenticated
  using (
    (select public.is_allowed_user())
    and exists (select 1 from public.questions q where q.id = question_id and q.published)
  );

-- ---------- Admins can add, change and delete content -------------------
drop policy if exists "Admins manage questions" on public.questions;
create policy "Admins manage questions" on public.questions
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Admins manage question assets" on public.question_assets;
create policy "Admins manage question assets" on public.question_assets
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select, insert, update, delete on
  public.questions, public.question_assets, public.question_topics, public.question_private
  to authenticated;
grant select on public.topic_question_counts to authenticated;

drop policy if exists "Admins upload question images" on storage.objects;
create policy "Admins upload question images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'question-images' and (select public.is_admin()));

drop policy if exists "Admins change question images" on storage.objects;
create policy "Admins change question images" on storage.objects
  for update to authenticated
  using (bucket_id = 'question-images' and (select public.is_admin()))
  with check (bucket_id = 'question-images' and (select public.is_admin()));

drop policy if exists "Admins delete question images" on storage.objects;
create policy "Admins delete question images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'question-images' and (select public.is_admin()));

-- ---------- Make yourself an admin --------------------------------------
-- Replace the address with yours (lower case) and run this line:
-- insert into public.admins (email) values ('you@example.com') on conflict do nothing;
