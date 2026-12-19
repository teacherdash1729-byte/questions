-- Optional: two example questions so you can see how the site looks.
-- Paste into Supabase > SQL Editor and Run AFTER schema.sql.
-- Delete them later in Table Editor > questions.

insert into public.questions
  (topic_id, title, series, paper, question_number, marks, difficulty,
   question_text, mark_scheme_text, solution_text, sort_order)
select t.id, v.title, v.series, v.paper, v.qn, v.marks, v.difficulty, v.q, v.ms, v.sol, v.sort_order
from (values
  ('P1-CH12', 'Sample: stationary points', 'Sample', 'Paper 1', '1', 5, 2,
$q$The curve $C$ has equation
$$y = x^3 - 6x^2 + 9x + 2$$
**(a)** Find $\dfrac{dy}{dx}$. **(2)**

**(b)** Hence find the coordinates of the stationary points of $C$. **(3)**$q$,
$ms$| Part | Answer | Marks |
|---|---|---|
| (a) | $\dfrac{dy}{dx} = 3x^2 - 12x + 9$ | M1 A1 |
| (b) | Sets $3x^2 - 12x + 9 = 0$ | M1 |
|  | $x = 1,\ x = 3$ | A1 |
|  | $(1,\ 6)$ and $(3,\ 2)$ | A1 |$ms$,
$sol$**(a)** Differentiate term by term:
$$\frac{dy}{dx} = 3x^2 - 12x + 9$$

**(b)** Stationary points are where $\dfrac{dy}{dx} = 0$:
$$3x^2 - 12x + 9 = 0 \;\Rightarrow\; x^2 - 4x + 3 = 0 \;\Rightarrow\; (x-1)(x-3) = 0$$
So $x = 1$ or $x = 3$.

When $x = 1$: $y = 1 - 6 + 9 + 2 = 6$.
When $x = 3$: $y = 27 - 54 + 27 + 2 = 2$.

The stationary points are $(1, 6)$ and $(3, 2)$.$sol$, 1),
  ('S1-CH7', 'Sample: binomial test', 'Sample', 'Paper 3', '2', 4, 2,
$q$A coin is thought to be biased towards heads. It is spun 20 times and lands heads 15 times.

Test, at the 5% level of significance, whether there is evidence that the coin is biased towards heads. **(4)**$q$,
$ms$- B1: $H_0: p = 0.5,\ H_1: p > 0.5$
- M1: $X \sim B(20, 0.5)$ and attempts $P(X \geqslant 15)$
- A1: $P(X \geqslant 15) = 0.0207$
- A1: $0.0207 < 0.05$, reject $H_0$: evidence the coin is biased towards heads$ms$,
$sol$Let $X$ be the number of heads, so $X \sim B(20, p)$.

$H_0: p = 0.5 \qquad H_1: p > 0.5$

Under $H_0$, $X \sim B(20, 0.5)$:
$$P(X \geqslant 15) = 1 - P(X \leqslant 14) = 1 - 0.9793 = 0.0207$$

Since $0.0207 < 0.05$, the result is significant. Reject $H_0$: there is evidence at the 5% level that the coin is biased towards heads.$sol$, 1)
) as v(topic_code, title, series, paper, qn, marks, difficulty, q, ms, sol, sort_order)
join public.topics t on t.code = v.topic_code;

-- Link the sample questions to their chapters.
insert into public.question_topics (question_id, topic_id)
select id, topic_id from public.questions
on conflict do nothing;
