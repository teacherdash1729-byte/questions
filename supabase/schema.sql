-- =====================================================================
-- A-level Maths Question Bank: database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then Run.
-- It is safe to run again: it will not delete any questions.
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

-- Pure, Statistics, Mechanics
create table if not exists public.sections (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  description text,
  sort_order  int  not null default 0
);

-- e.g. "Differentiation", "Hypothesis testing"
create table if not exists public.topics (
  id         bigint generated always as identity primary key,
  section_id bigint not null references public.sections(id) on delete cascade,
  name       text not null,
  sort_order int  not null default 0,
  unique (section_id, name)
);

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

-- ---------- Starting sections and topics (Edexcel 9MA0) --------------

insert into public.sections (name, description, sort_order) values
  ('Pure Mathematics', 'Papers 1 and 2', 1),
  ('Statistics',       'Paper 3, Section A', 2),
  ('Mechanics',        'Paper 3, Section B', 3)
on conflict (name) do nothing;

insert into public.topics (section_id, name, sort_order)
select s.id, t.name, t.sort_order
from (values
  ('Pure Mathematics', 'Proof', 1),
  ('Pure Mathematics', 'Algebra and functions', 2),
  ('Pure Mathematics', 'Coordinate geometry', 3),
  ('Pure Mathematics', 'Sequences and series', 4),
  ('Pure Mathematics', 'Trigonometry', 5),
  ('Pure Mathematics', 'Exponentials and logarithms', 6),
  ('Pure Mathematics', 'Differentiation', 7),
  ('Pure Mathematics', 'Integration', 8),
  ('Pure Mathematics', 'Numerical methods', 9),
  ('Pure Mathematics', 'Vectors', 10),
  ('Statistics', 'Statistical sampling', 1),
  ('Statistics', 'Data presentation and interpretation', 2),
  ('Statistics', 'Probability', 3),
  ('Statistics', 'Statistical distributions', 4),
  ('Statistics', 'Hypothesis testing', 5),
  ('Mechanics', 'Quantities and units', 1),
  ('Mechanics', 'Kinematics', 2),
  ('Mechanics', 'Forces and Newton''s laws', 3),
  ('Mechanics', 'Moments', 4)
) as t(section_name, name, sort_order)
join public.sections s on s.name = t.section_name
on conflict (section_id, name) do nothing;
