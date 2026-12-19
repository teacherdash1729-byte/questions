-- Run once in Supabase > SQL Editor.
-- Replaces the first list of topics with Edexcel textbook chapters, grouped by topic area.
-- Any questions you already added are moved to the matching chapter, not deleted.
-- Safe to run more than once.

alter table public.topics add column if not exists code text unique;
alter table public.topics drop constraint if exists topics_section_id_name_key;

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

-- Move questions from the old topics to the matching new chapter.
update public.questions q
set topic_id = new_t.id
from public.topics old_t
join (values
  ('Proof', 'P2-CH1'),
  ('Algebra and functions', 'P1-CH1'),
  ('Coordinate geometry', 'P1-CH5'),
  ('Sequences and series', 'P2-CH3'),
  ('Trigonometry', 'P1-CH9'),
  ('Exponentials and logarithms', 'P1-CH14'),
  ('Differentiation', 'P1-CH12'),
  ('Integration', 'P1-CH13'),
  ('Numerical methods', 'P2-CH10'),
  ('Vectors', 'P1-CH11'),
  ('Statistical sampling', 'S1-CH1'),
  ('Data presentation and interpretation', 'S1-CH3'),
  ('Probability', 'S1-CH5'),
  ('Statistical distributions', 'S1-CH6'),
  ('Hypothesis testing', 'S1-CH7'),
  ('Quantities and units', 'M1-CH8'),
  ('Kinematics', 'M1-CH9'),
  ('Forces and Newton''s laws', 'M1-CH10'),
  ('Moments', 'M2-CH4')
) as m(old_name, new_code) on m.old_name = old_t.name
join public.topics new_t on new_t.code = m.new_code
where q.topic_id = old_t.id and old_t.code is null;

-- Remove the old topics (only ones with no questions left) and the old "Pure Mathematics" area.
delete from public.topics t
where t.code is null
  and not exists (select 1 from public.questions q where q.topic_id = t.id);

delete from public.sections s
where not exists (select 1 from public.topics t where t.section_id = s.id);

-- Check: should show 10 topic areas and 45 chapters.
select (select count(*) from public.sections) as topic_areas,
       (select count(*) from public.topics)   as chapters;
