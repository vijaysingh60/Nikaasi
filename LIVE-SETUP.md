# Nikaasi Live: setup

Nikaasi Live is the private progress link each client gets on WhatsApp. It lives inside this website:

| Page | Who uses it | Address |
|---|---|---|
| `admin.html` | Nikaasi's team (login required) | `https://nikaasiventures.com/admin.html` |
| `track.html` | Clients (no login, private link) | `https://nikaasiventures.com/track.html#<link code>` |

Until the steps below are done, `track.html#demo` and `track.html#demo-rollout` show example links with sample data, and `admin.html` shows a "connect the database" notice.

## 1. Create the database (about 10 minutes, once)

1. Sign up at supabase.com **with a Nikaasi email address** so the account belongs to Nikaasi.
2. New project. Name: `nikaasi-live`. Region: **Mumbai (ap-south-1)**. Save the database password somewhere safe.
3. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and press **Run**. It creates the tables, the privacy rules, the ten standard stages and the `live` file bucket. It is safe to run again.

## 2. Add the team logins (2–3 people)

1. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Only people you add can log in.
2. **Authentication → Users → Add user → Create new user**. Enter their email and a password, tick **Auto confirm user**. Each person should change their password to one only they know.
3. Back in **SQL Editor**, give each of them team access (change the name and email):

```sql
insert into public.admins (user_id, name)
select id, 'Nikhil Khanna' from auth.users where email = 'nikhil@nikaasiventures.com'
on conflict do nothing;
```

To remove someone later: delete them under **Authentication → Users**.
To reset a password: **Authentication → Users → … → Send password recovery**, or set a new one there.

## 3. Connect the website

**Project Settings → API**. Copy the **Project URL** and the **anon public** key into `js/live-config.js`:

```js
window.NIKAASI_LIVE = {
  SUPABASE_URL: 'https://xxxxxxxxxxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOi...',
  BUCKET: 'live'
};
```

The anon key is designed to be public; the database rules decide what it can do. **Never** put the `service_role` key in the website.

Deploy the site as usual. Then sign in at `/admin.html`.

## Using it

1. **New project** → name, address, handover date, project manager. Choose a client to group several stores under one link (or "+ New client…").
2. The **Link** tab gives the client link, with **Copy** and **Send on WhatsApp**. A client group also has its own link that shows every store.
3. **Stages**: set planned dates at the start; press **Done today** (or set the actual date) as each stage finishes.
4. **Photos**: take or choose photos on the phone at site, add one line for the client, press Upload. Photos are resized on the phone first. If the network drops, they wait in a queue on that phone and upload by themselves when it comes back (keep the page open, or open it again later).
5. **Pending**: what you are waiting for from the client, and what is pending from Nikaasi. Tick an item when it is done and it leaves the client's link.
6. **Documents**: approved drawings, the schedule, the handover report.
7. **Comments**: clients can leave a comment or remark on their link, on the whole project, on a photo or on a "Waiting on you" item. New ones show as a red count on the project and under **Client comments**. Reply there (the reply appears on the client's link and marks the comment as handled), mark it handled without replying, or hide it from the link. The **Comments** tab also lets you post a message to the client. You are not notified on your phone, so check the admin page daily.
8. **Make a new link** switches off the old one at once (use it if a link was forwarded by mistake). **Archive** hides a finished project and turns its link off.

## Privacy, in short

- Clients never log in and never touch the tables. The only thing a link can add is a comment, through one checked function: it needs a valid link, limits names to 60 and comments to 1,000 characters, and refuses more than 10 comments in 10 minutes (60 a day) on one project. Anyone with the link can comment, including people the client forwards it to.
- A link asks the database for one project (or one client's stores) by its 32-character code and gets back only what the link displays.
- Prices, rates and vendor names are not stored anywhere in Nikaasi Live. Keep them out of notes, pending items and documents, because everything in those is shown to the client.
- Photos and documents open only by their exact, unguessable address; the bucket cannot be listed.
- Both pages are marked noindex and blocked in `robots.txt`, so search engines do not list them.

## Good to know

- Supabase's free plan covers this comfortably (500 MB database, 1 GB files at the time of writing; check supabase.com/pricing). A free project **pauses after a week with no activity**; daily use keeps it awake. Move to the Pro plan once client links are live so it never pauses.
- A nicer client address such as `live.nikaasiventures.com` can point at the same site later; links keep working as long as `track.html` is served there.
- Phase two ideas from the brief (automatic WhatsApp message on each update, weekly report, handover sign-off) can be added on top of this database.
