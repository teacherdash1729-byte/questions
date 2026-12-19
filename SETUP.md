# Setting up the question bank

About 30 minutes, done once. You need your Supabase, Google Cloud and Vercel logins.
The order matters a little: Supabase first, because Google and Vercel both need its details.

---

## 1. Supabase (database and sign-in)

I recommend a **new Supabase project** for the question bank, so students never share
a database with your teacher dashboard.

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
   Name it `questions`, pick region **London (eu-west-2)**, set a database password
   (save it somewhere), and create it.
2. When it has finished, open **SQL Editor > New query**. Paste the whole of
   [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. This makes the tables,
   the Pure / Statistics / Mechanics topics, the security rules, and a private
   `question-images` storage folder.
   *Already ran it before 19 December 2026?* Also run
   [`supabase/2026-12-19-allow-harrowhongkong.sql`](supabase/2026-12-19-allow-harrowhongkong.sql),
   which switches the allowed domain to `harrowhongkong.hk`.
3. Optional: run [`supabase/sample-questions.sql`](supabase/sample-questions.sql) the same way
   to add two example questions, so you can see how the site looks.
4. Open **Project Settings > API Keys** (or the **Connect** button at the top) and copy:
   - the **Project URL** (looks like `https://abcd1234.supabase.co`)
   - the **Publishable key** (starts `sb_publishable_`). If you only see the older
     "anon public" key, that works too.

   You will paste both into Vercel in step 3.

## 2. Google ("Sign in with Google")

Pupils sign in with their Harrow Hong Kong Google account (`@harrowhongkong.hk`). Anyone on that
domain gets in straight away; every other account is turned away. There is nothing to approve.

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and choose the
   **questions** project.
2. Open **APIs & Services > Credentials** and click your OAuth client (Web application).
   Check that **Authorised redirect URIs** contains
   `https://zxulomrogpmtywyuliia.supabase.co/auth/v1/callback`.
   You need the **Client ID** and **Client secret** from this page for step 4.
3. **Let pupils in:** while the app is in **Testing** mode, only listed test users can sign
   in. Go to **Google Auth Platform > Audience** and click **Publish app**. The site only asks
   for name and email, so Google does not need to review it. Publishing does not open the
   site to everyone: the site and the database both turn away anything that isn't `@harrowhongkong.hk`.
4. In Supabase: **Authentication > Sign In / Providers**.
   - **Google**: turn it on, paste the Client ID and Client secret, and **Save**.
   - **Azure**: turn it off (the site no longer uses Microsoft).
5. Still in Supabase: **Authentication > URL Configuration**.
   - **Site URL**: `https://questions.tailordash.app`
   - **Redirect URLs**: `https://questions.tailordash.app/**` and, if you want to run it on
     your own computer, `http://localhost:3000/**`.

**If a pupil sees "Access blocked" from Google:** the school's Google Workspace admin may only
allow apps they have approved. Ask Harrow Hong Kong IT to allow the app: in the Google Admin
console, **Security > Access and data control > API controls > Manage third-party app
access**, add the app by its Client ID and set it to **Trusted** (or Limited).

## 3. Vercel (the website)

1. Go to [vercel.com/new](https://vercel.com/new) and import the **questions** GitHub repo.
   Vercel spots that it is a Next.js app, so leave the build settings alone.
2. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | the Project URL from step 1.4 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the Publishable key from step 1.4 |
   | `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS` | optional. Leave it out (or set it to `harrowhongkong.hk`) to allow only Harrow Hong Kong accounts. To allow more than one domain, list them separated by commas |
   | `ALLOWED_EMAILS` | optional. Individual extra accounts, such as your personal Gmail, separated by commas. See "Letting in individual accounts" below |

3. Click **Deploy**.
4. In the new project: **Settings > Domains > Add** and type `questions.tailordash.app`.
   Because you bought tailordash.app through Vercel, it sets up the DNS by itself.
5. Visit **https://questions.tailordash.app** and click **Sign in with Google**.

From now on, every pull request you merge goes live by itself in a minute or two.

---

## Who can sign in

Only Harrow Hong Kong Google accounts (`@harrowhongkong.hk`). Anyone else who tries sees "Only Harrow
accounts can sign in". This is checked in two places, so it holds even if one is misconfigured:

- the website, using `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS` (default `harrowhongkong.hk`);
- the database, using the `allowed_email_domains()` function in `supabase/schema.sql`.

To change the domains, change both: edit the list in that function and run the file again in
the SQL Editor, and set the Vercel variable to the same list.

### Letting in individual accounts

To let one extra account in, such as your personal Gmail, add it in both places:

1. **Supabase > SQL Editor**, run (with the real address, in lower case):
   ```sql
   insert into public.allowed_emails (email, note) values ('name@gmail.com', 'Teacher');
   ```
2. **Vercel > Settings > Environment Variables**: add `ALLOWED_EMAILS` with the same
   address (several are separated by commas), then **Deployments > ... > Redeploy**.

To remove someone, delete their row in **Table Editor > allowed_emails** and take them out
of `ALLOWED_EMAILS`. The addresses are kept out of the code on purpose, because the code is public.

---

## Adding questions

Use **Supabase > Table Editor > questions > Insert row**. Each question needs a `topic_id`
(look it up in the `topics` table). Everything else is optional.

| Column | What to put |
|---|---|
| `series`, `paper`, `question_number` | e.g. `June 2022`, `Paper 1`, `5`. These drive the **Papers** page. |
| `title` | optional name shown instead of "June 2022 · Paper 1 · Q5" |
| `marks`, `difficulty` | difficulty is 1 Foundation, 2 Standard, 3 Challenge |
| `question_text`, `mark_scheme_text`, `solution_text` | text with maths (see below) |
| `question_image`, `mark_scheme_image`, `solution_image` | an image path from Storage (see below) |
| `published` | untick to hide a question while you work on it |
| `sort_order` | order within the topic (lower first) |

**Writing maths.** Use LaTeX inside dollar signs, as in Overleaf:

```
The curve $C$ has equation $$y = x^3 - 6x^2 + 9x + 2$$
**(a)** Find $\dfrac{dy}{dx}$. **(2)**
```

- `$...$` is maths in a sentence, `$$...$$` is maths on its own centred line.
- `**bold**` for part labels and marks; a new line in the box is a new line on the page.
- Tables for mark schemes: `| Part | Answer | Marks |`, then `|---|---|---|`, then one row per line.

**Using images instead** (a screenshot of a past paper question or mark scheme):

1. **Supabase > Storage > question-images > Upload file**. Folders are fine, e.g. `2022-june/p1-q5.png`.
2. Put that path (`2022-june/p1-q5.png`) in `question_image`, `mark_scheme_image` or `solution_image`.

You can use text, an image, or both for any part. Images stay private: only signed-in
students can see them.

## Running it on your own computer (optional)

```
cp .env.example .env.local   # then fill in the two Supabase values
npm install
npm run dev                  # open http://localhost:3000
```
