-- Run once in Supabase > SQL Editor if you already ran an older schema.sql.
-- Lets individual email addresses in alongside the school domain.
-- (Running the whole of schema.sql again does the same thing.)
-- Then add each address, for example:
--   insert into public.allowed_emails (email, note) values ('someone@gmail.com', 'Teacher');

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
