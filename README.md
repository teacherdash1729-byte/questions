# A-level Maths Question Bank

Edexcel A-level Mathematics (9MA0) exam questions with mark schemes and worked
solutions, for Harrow students. Lives at **questions.tailordash.app**.

- Students sign in with their Harrow Microsoft account (harrowschool.org.uk only), pick a topic (or a past paper), try a question, then reveal
  the mark scheme and worked solution. Works on phone, tablet and computer.
- Content is stored in Supabase: text with LaTeX maths, images, or both.
- No AI or paid API calls.

**First time? Follow [SETUP.md](SETUP.md).**

## How it fits together

| Piece | Job |
|---|---|
| Next.js (this repo) | the website |
| Supabase | database, sign-in, image storage |
| Microsoft Entra | the "Sign in with Microsoft" button for Harrow accounts |
| Vercel | hosts the site; deploys each merge to `main` |

## Code map

- `src/proxy.ts`: sends anyone not signed in to `/login`
- `src/app/login`, `src/app/auth/*`: Microsoft sign-in and sign-out
- `src/app/(bank)/`: topics, papers, question pages
- `src/components/MathText.tsx`: Markdown + LaTeX (KaTeX) rendering
- `supabase/schema.sql`: tables, security rules, storage bucket, starting topics
