-- Run once in Supabase > SQL Editor if you already ran an older schema.sql.
-- Lets only @harrowhongkong.hk accounts read the question bank.
-- (Running the whole of schema.sql again does the same thing.)

create or replace function public.allowed_email_domains() returns text[]
language sql immutable set search_path = '' as $$
  select array['harrowhongkong.hk']
$$;
