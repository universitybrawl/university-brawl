# University Brawl: putting it online

The game is a plain web page: the files in this folder are all it needs. Two free services make it
reachable and add the online extras.

| What | Service | Cost | Needed for |
|---|---|---|---|
| The web address friends open | GitHub Pages | free | everything |
| Connecting two players | PeerJS public matchmaker | free, no account | online fights by room code |
| Open-games list + win/loss table | Supabase | free tier, account | the lobby and leaderboard (optional) |

## 1. GitHub Pages (the link)
1. Make a free account at github.com (email, password, a username, and the email code).
2. Make a new **public** repository called `university-brawl`.
3. Upload every file in this folder except `.claude/`, the `test-*.js` files and `SETUP.md`.
4. Repository **Settings > Pages**: Source "Deploy from a branch", branch `main`, folder `/ (root)`, Save.
5. After a minute the game is at `https://<username>.github.io/university-brawl/`.

To update the game later, upload the changed files again. The site refreshes within a minute or two.

## 2. Supabase (open games and win table, optional)
1. Sign in at supabase.com (the "Continue with GitHub" button works) and create a new project
   (any name, pick a database password and keep it, region "Canada (Central)").
2. **SQL Editor > New query**: paste all of `supabase.sql`, press **Run**.
3. **Project Settings > API**: copy the *Project URL* and the *anon public* key into `config.js`.
4. Upload `config.js` to GitHub again.

The anon key is designed to sit in web pages. The rules in `supabase.sql` only let it list, open
and close rooms, and add or read results. Nobody can edit or delete a result.

## Good to know
- The free Supabase project goes to sleep after a week with no visits. Wake it with one click in
  the Supabase dashboard.
- Online play connects the two browsers directly. On a very strict network (some workplaces and
  hotels) the connection can fail. Home internet and phone hotspots normally work.
- Both players need the same version: after an update, everyone reloads the page.
