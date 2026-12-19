-- =====================================================================
-- A-level Maths Question Bank: database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then Run.
-- It is safe to run again: it will not delete any questions.
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

-- Topic areas, e.g. "Calculus", "Statistics"
create table if not exists public.sections (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  description text,
  sort_order  int  not null default 0
);

-- Chapters, e.g. code "P1-CH2", name "Quadratics"
create table if not exists public.topics (
  id         bigint generated always as identity primary key,
  section_id bigint not null references public.sections(id) on delete cascade,
  code       text unique,
  name       text not null,
  sort_order int  not null default 0
);
-- Upgrades from the first version (topics had no code, names were unique per area)
alter table public.topics add column if not exists code text unique;
alter table public.topics drop constraint if exists topics_section_id_name_key;

create table if not exists public.questions (
  id                uuid primary key default gen_random_uuid(),
  topic_id          bigint not null references public.topics(id) on delete restrict,

  -- Where the question comes from (all optional)
  title             text,          -- optional display title, e.g. "Chain rule with trig"
  series            text,          -- e.g. "June 2022"
  paper             text,          -- e.g. "Paper 1", "Paper 2", "Paper 3"
  question_number   text,          -- e.g. "5" or "5b"
  marks             int  check (marks is null or marks >= 0),
  difficulty        smallint check (difficulty between 1 and 3), -- 1 Foundation, 2 Standard, 3 Challenge

  -- Content. Use text (Markdown with LaTeX: $x^2$ inline, $$...$$ on its own line),
  -- an image (path in the "question-images" Storage bucket), or both.
  question_text     text,
  question_image    text,
  mark_scheme_text  text,
  mark_scheme_image text,
  solution_text     text,
  solution_image    text,

  published         boolean not null default true,  -- untick to hide from students
  sort_order        int not null default 0,          -- order within a topic
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists questions_topic_idx  on public.questions (topic_id, sort_order);
create index if not exists questions_series_idx on public.questions (series, paper);

-- Keep updated_at current
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists questions_updated_at on public.questions;
create trigger questions_updated_at before update on public.questions
  for each row execute function public.set_updated_at();

-- ---------- Views used by the site -----------------------------------
-- security_invoker = true means the views obey the same rules as the tables.

create or replace view public.topic_question_counts with (security_invoker = true) as
  select topic_id, count(*)::int as question_count
  from public.questions
  where published
  group by topic_id;

create or replace view public.paper_question_counts with (security_invoker = true) as
  select series, paper, count(*)::int as question_count
  from public.questions
  where published and series is not null
  group by series, paper;

-- ---------- Security: only signed-in Harrow users can read ------------

-- The email domains allowed in. Keep in step with NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS
-- in Vercel. To add a domain: array['harrowhongkong.hk', 'another.domain']
create or replace function public.allowed_email_domains() returns text[]
language sql immutable set search_path = '' as $$
  select array['harrowhongkong.hk']
$$;

-- Extra individual accounts allowed in, e.g. a teacher's personal Gmail.
-- Add one with:  insert into public.allowed_emails (email) values ('someone@gmail.com');
-- Also add it to ALLOWED_EMAILS in Vercel. Nobody can read this table through the website.
create table if not exists public.allowed_emails (
  email      text primary key check (email = lower(email)),
  note       text,
  created_at timestamptz not null default now()
);
alter table public.allowed_emails enable row level security;
revoke all on public.allowed_emails from anon, authenticated;

-- True when the signed-in user's email is on an allowed domain or in allowed_emails.
-- "security definer" lets it check allowed_emails, which users cannot read directly.
create or replace function public.is_allowed_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    split_part(lower(auth.jwt() ->> 'email'), '@', 2) = any (public.allowed_email_domains())
    or exists (
      select 1 from public.allowed_emails a where a.email = lower(auth.jwt() ->> 'email')
    ),
    false
  )
$$;
revoke all on function public.is_allowed_user() from public, anon;
grant execute on function public.is_allowed_user() to authenticated;

alter table public.sections  enable row level security;
alter table public.topics    enable row level security;
alter table public.questions enable row level security;

drop policy if exists "Signed-in users can read sections" on public.sections;
drop policy if exists "Harrow users can read sections" on public.sections;
create policy "Harrow users can read sections" on public.sections
  for select to authenticated using ((select public.is_allowed_user()));

drop policy if exists "Signed-in users can read topics" on public.topics;
drop policy if exists "Harrow users can read topics" on public.topics;
create policy "Harrow users can read topics" on public.topics
  for select to authenticated using ((select public.is_allowed_user()));

drop policy if exists "Signed-in users can read published questions" on public.questions;
drop policy if exists "Harrow users can read published questions" on public.questions;
create policy "Harrow users can read published questions" on public.questions
  for select to authenticated using (published and (select public.is_allowed_user()));

-- Nobody can add, change or delete rows through the website.
-- You (Steve) edit content in the Supabase Table Editor, which bypasses these rules.
revoke all on public.sections, public.topics, public.questions,
  public.topic_question_counts, public.paper_question_counts from anon;
revoke insert, update, delete on public.sections, public.topics, public.questions from authenticated;
grant select on public.sections, public.topics, public.questions,
  public.topic_question_counts, public.paper_question_counts to authenticated;

-- ---------- Image storage --------------------------------------------
-- A private bucket for question, mark scheme and solution images.
-- Only Harrow users can view them. Upload in Supabase > Storage > question-images, then put the file's path
-- (e.g. "2022-june/p1-q5.png") in question_image / mark_scheme_image / solution_image.

insert into storage.buckets (id, name, public)
values ('question-images', 'question-images', false)
on conflict (id) do nothing;

drop policy if exists "Signed-in users can view question images" on storage.objects;
drop policy if exists "Harrow users can view question images" on storage.objects;
create policy "Harrow users can view question images" on storage.objects
  for select to authenticated
  using (bucket_id = 'question-images' and (select public.is_allowed_user()));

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

-- Make yourself an admin --------------------------------------
-- Replace the address with yours (lower case) and run this line:
-- insert into public.admins (email) values ('you@example.com') on conflict do nothing;

-- ---------- Topic areas and chapters (Edexcel A level, Pearson textbook chapters) ----
-- Codes: P1 = Pure Year 1, P2 = Pure Year 2, S1/M1 = Statistics and Mechanics Year 1,
-- S2/M2 = Statistics and Mechanics Year 2. Rename, move or add chapters freely in
-- Table Editor > topics (section_id = topic area, sort_order = order in that area).

insert into public.sections (name, description, sort_order) values
  ('Algebra and functions', 'Pure', 1),
  ('Coordinate geometry', 'Pure', 2),
  ('Sequences, series and binomial', 'Pure', 3),
  ('Trigonometry', 'Pure', 4),
  ('Exponentials and logarithms', 'Pure', 5),
  ('Calculus', 'Pure', 6),
  ('Numerical methods', 'Pure', 7),
  ('Vectors', 'Pure', 8),
  ('Statistics', 'Paper 3, Section A', 9),
  ('Mechanics', 'Paper 3, Section B', 10)
on conflict (name) do update set description = excluded.description, sort_order = excluded.sort_order;

insert into public.topics (section_id, code, name, sort_order)
select s.id, t.code, t.name, t.sort_order
from (values
  ('Algebra and functions', 'P1-CH1', 'Algebraic expressions', 1),
  ('Algebra and functions', 'P1-CH2', 'Quadratics', 2),
  ('Algebra and functions', 'P1-CH3', 'Equations and inequalities', 3),
  ('Algebra and functions', 'P1-CH4', 'Graphs and transformations', 4),
  ('Algebra and functions', 'P1-CH7', 'Algebraic methods', 5),
  ('Algebra and functions', 'P2-CH1', 'Algebraic methods', 6),
  ('Algebra and functions', 'P2-CH2', 'Functions and graphs', 7),
  ('Coordinate geometry', 'P1-CH5', 'Straight line graphs', 1),
  ('Coordinate geometry', 'P1-CH6', 'Circles', 2),
  ('Coordinate geometry', 'P2-CH8', 'Parametric equations', 3),
  ('Sequences, series and binomial', 'P1-CH8', 'The binomial expansion', 1),
  ('Sequences, series and binomial', 'P2-CH3', 'Sequences and series', 2),
  ('Sequences, series and binomial', 'P2-CH4', 'Binomial expansion', 3),
  ('Trigonometry', 'P1-CH9', 'Trigonometric ratios', 1),
  ('Trigonometry', 'P1-CH10', 'Trigonometric identities and equations', 2),
  ('Trigonometry', 'P2-CH5', 'Radians', 3),
  ('Trigonometry', 'P2-CH6', 'Trigonometric functions', 4),
  ('Trigonometry', 'P2-CH7', 'Trigonometry and modelling', 5),
  ('Exponentials and logarithms', 'P1-CH14', 'Exponentials and logarithms', 1),
  ('Calculus', 'P1-CH12', 'Differentiation', 1),
  ('Calculus', 'P1-CH13', 'Integration', 2),
  ('Calculus', 'P2-CH9', 'Differentiation', 3),
  ('Calculus', 'P2-CH11', 'Integration', 4),
  ('Numerical methods', 'P2-CH10', 'Numerical methods', 1),
  ('Vectors', 'P1-CH11', 'Vectors', 1),
  ('Vectors', 'P2-CH12', 'Vectors', 2),
  ('Statistics', 'S1-CH1', 'Data collection', 1),
  ('Statistics', 'S1-CH2', 'Measures of location and spread', 2),
  ('Statistics', 'S1-CH3', 'Representations of data', 3),
  ('Statistics', 'S1-CH4', 'Correlation', 4),
  ('Statistics', 'S1-CH5', 'Probability', 5),
  ('Statistics', 'S1-CH6', 'Statistical distributions', 6),
  ('Statistics', 'S1-CH7', 'Hypothesis testing', 7),
  ('Statistics', 'S2-CH1', 'Regression, correlation and hypothesis testing', 8),
  ('Statistics', 'S2-CH2', 'Conditional probability', 9),
  ('Statistics', 'S2-CH3', 'The normal distribution', 10),
  ('Mechanics', 'M1-CH8', 'Modelling in mechanics', 1),
  ('Mechanics', 'M1-CH9', 'Constant acceleration', 2),
  ('Mechanics', 'M1-CH10', 'Forces and motion', 3),
  ('Mechanics', 'M1-CH11', 'Variable acceleration', 4),
  ('Mechanics', 'M2-CH4', 'Moments', 5),
  ('Mechanics', 'M2-CH5', 'Forces and friction', 6),
  ('Mechanics', 'M2-CH6', 'Projectiles', 7),
  ('Mechanics', 'M2-CH7', 'Applications of forces', 8),
  ('Mechanics', 'M2-CH8', 'Further kinematics', 9)
) as t(area, code, name, sort_order)
join public.sections s on s.name = t.area
on conflict (code) do nothing;
