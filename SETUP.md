# Setting up the question bank

About 30 minutes, done once. You need your Supabase and Vercel logins and your Harrow Microsoft account.
The order matters a little: Supabase first, because Microsoft and Vercel both need its details.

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

## 2. Microsoft ("Sign in with Microsoft")

Harrow accounts are Microsoft 365, so pupils sign in with Microsoft. You register the site
with Microsoft once, then give Supabase the details.

**Which Microsoft account to use.** Sign in to the Azure portal with your **Harrow**
account, so the site is registered inside Harrow's own Microsoft directory. Then only
Harrow accounts can ever use it ("single tenant"), which is the safest choice.
If Microsoft says you don't have permission to register apps, see
[If Harrow's settings block you](#if-harrows-settings-block-you) below.

### 2a. Register the site with Microsoft

1. Go to [portal.azure.com](https://portal.azure.com) and sign in with your Harrow account.
   (You don't need an Azure subscription or to pay anything for this.)
2. In the search bar at the top, type **App registrations** and open it.
3. Click **+ New registration** and fill in:
   - **Name**: `Harrow A-level Maths Questions` (pupils may see this name)
   - **Supported account types**: **Accounts in this organizational directory only
     (Harrow School only - Single tenant)**
   - **Redirect URI**: choose **Web**, then paste
     `https://zxulomrogpmtywyuliia.supabase.co/auth/v1/callback`
     (Supabase shows this same link, with a copy button, on its Azure page in step 2c.)
   - Click **Register**.
4. You land on the app's **Overview** page. Copy two values into a note:
   - **Application (client) ID**
   - **Directory (tenant) ID**
5. In the left menu, click **Certificates & secrets > Client secrets > + New client secret**.
   - Description: `Supabase`. Expires: **24 months** (put a reminder in your calendar to make
     a new one before then, or sign-in will stop working).
   - Click **Add**, then straight away copy the **Value** column (not the "Secret ID").
     Microsoft only shows it once.

### 2b. Make sure Microsoft sends a checked email address

1. Still in the app, click **Manifest** in the left menu.
2. Find the line `"optionalClaims": null,` (or an existing `"optionalClaims"` block) and
   replace it with:

   ```json
   "optionalClaims": {
     "idToken": [
       { "name": "email", "source": null, "essential": false, "additionalProperties": [] },
       { "name": "xms_edov", "source": null, "essential": false, "additionalProperties": [] }
     ],
     "accessToken": [
       { "name": "xms_edov", "source": null, "essential": false, "additionalProperties": [] }
     ],
     "saml2Token": []
   },
   ```
3. Click **Save**. (If it shows an error, undo the change and carry on: this step is extra
   safety, not essential.)

### 2c. Turn on Microsoft in Supabase

1. In Supabase: **Authentication > Sign In / Providers > Azure**. Turn it on.
2. Paste:
   - **Application (client) ID** into **Client ID**
   - the secret **Value** into **Secret Value**
   - **Azure Tenant URL**: `https://login.microsoftonline.com/` followed by your
     **Directory (tenant) ID**, e.g. `https://login.microsoftonline.com/1234abcd-...`
3. Click **Save**.
4. On the same page, open **Google** and turn it **off** (the site no longer uses it).
5. Check **Authentication > URL Configuration**:
   - **Site URL**: `https://questions.tailordash.app`
   - **Redirect URLs**: `https://questions.tailordash.app/**` (and `http://localhost:3000/**`
     if you run it on your own computer).

### If Harrow's settings block you

Many schools stop staff from registering apps or from agreeing to new apps. You will see
one of these:

- **"You do not have access"** when you click New registration: ask Harrow IT to register
  it for you using steps 2a and 2b, and to send you the three values (client ID, tenant ID,
  secret value).
- **"Need admin approval"** the first time you or a pupil signs in: ask Harrow IT to open
  **Enterprise applications > Harrow A-level Maths Questions > Permissions** and click
  **Grant admin consent for Harrow School**. The site only asks for each person's name and
  email address (`openid`, `profile`, `email`), which is the smallest request an app can make.

**Fallback, if IT can't help soon:** register the app with a personal Microsoft account
instead, choosing **Accounts in any organizational directory (Any Microsoft Entra ID
tenant - Multitenant)**, and leave **Azure Tenant URL** blank in Supabase. The site and the
database still reject anything that isn't an @harrowschool.org.uk email. Harrow's
"admin approval" rule may still apply, though.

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
5. Visit **https://questions.tailordash.app** and click **Sign in with Microsoft**.

From now on, every pull request you merge goes live by itself in a minute or two.

---

## Who can sign in

Only Harrow Microsoft accounts (`@harrowschool.org.uk`). Anyone else who tries sees "Only Harrow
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
