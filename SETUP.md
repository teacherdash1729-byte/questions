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
3. Optional: run [`supabase/sample-questions.sql`](supabase/sample-questions.sql) the same way
   to add two example questions, so you can see how the site looks.
4. Open **Project Settings > API Keys** (or the **Connect** button at the top) and copy:
   - the **Project URL** (looks like `https://abcd1234.supabase.co`)
   - the **Publishable key** (starts `sb_publishable_`). If you only see the older
     "anon public" key, that works too.

   You will paste both into Vercel in step 3.

## 2. Google Cloud ("Sign in with Google")

You can reuse the Google Cloud project you already have for the dashboard.

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and choose your project.
2. Open **APIs & Services > Credentials > Create credentials > OAuth client ID**.
   - Application type: **Web application**. Name: `Question bank`.
   - **Authorised JavaScript origins**: `https://questions.tailordash.app`
   - **Authorised redirect URIs**: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
     (Supabase shows this exact link on its Google provider page, step 4 below, with a copy button.)
   - Click **Create**, then copy the **Client ID** and **Client secret**.
3. **Important for students:** your app is in **Testing** mode, which only lets listed test
   users sign in. Go to **Google Auth Platform > Audience** (older screens: **OAuth consent
   screen**) and click **Publish app**. Because the site only asks for name and email, Google
   does not need to review it. Publishing does not open the site to everyone: the site itself
   turns away any account that is not a Harrow one (see "Who can sign in" below).
4. Back in Supabase: **Authentication > Sign In / Providers > Google**. Turn it on, paste the
   Client ID and Client secret, and **Save**.
5. Still in Supabase: **Authentication > URL Configuration**.
   - **Site URL**: `https://questions.tailordash.app`
   - **Redirect URLs**: add `https://questions.tailordash.app/**` and, if you want to run it on
     your own computer, `http://localhost:3000/**`.

## 3. Vercel (the website)

1. Go to [vercel.com/new](https://vercel.com/new) and import the **questions** GitHub repo.
   Vercel spots that it is a Next.js app, so leave the build settings alone.
2. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | the Project URL from step 1.4 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the Publishable key from step 1.4 |
   | `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS` | optional. Leave out to allow only `harrowschool.org.uk` accounts. If pupils use a different domain, list both, separated by a comma |

3. Click **Deploy**.
4. In the new project: **Settings > Domains > Add** and type `questions.tailordash.app`.
   Because you bought tailordash.app through Vercel, it sets up the DNS by itself.
5. Visit **https://questions.tailordash.app** and sign in with Google.

From now on, every pull request you merge goes live by itself in a minute or two.

---

## Who can sign in

Only Harrow Google accounts (`@harrowschool.org.uk`). Anyone else who tries sees "Only Harrow
accounts can sign in". This is checked in two places, so it holds even if one is misconfigured:

- the website, using `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS` (default `harrowschool.org.uk`);
- the database, using the `allowed_email_domains()` function in `supabase/schema.sql`.

To change the domains, change both: edit the list in that function and run the file again in
the SQL Editor, and set the Vercel variable to the same list.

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
