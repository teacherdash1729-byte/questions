-- Site-wide settings set by admins, e.g. the syllabus order every student uses.
-- Paste into the Supabase SQL Editor and run once.

create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon;

drop policy if exists "Harrow users can read site settings" on public.site_settings;
create policy "Harrow users can read site settings" on public.site_settings
  for select to authenticated using ((select public.is_allowed_user()));

drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select, insert, update, delete on public.site_settings to authenticated;
