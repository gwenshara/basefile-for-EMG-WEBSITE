# Turning on real accounts + shared trade ads (Supabase, free)

Your site is on GitHub Pages, which can only serve files. Supabase is the small server that stores
accounts and trade ads. Takes about 10 minutes, once.

1. Go to https://supabase.com, sign up, click **New project** (any name, pick a region near you, save the database password somewhere).
2. **Authentication > Sign In / Providers > Email**: turn **Confirm email OFF** and save.
   (Usernames are turned into a private login e-mail, so nobody receives mail.)
3. **SQL Editor > New query**: paste all of `supabase-setup.sql` and press **Run**. Then do the same with `supabase-setup-2.sql` (shared catalog edits + shared Log Update).
4. **Project Settings > API**: copy the **Project URL** and the **anon public** key into `supabase-config.js`.
   Never use the `service_role` key.
5. Upload/commit all the files to your GitHub repo (replace the old ones), wait a minute, hard refresh the site.
6. **Create your admin account**: on gwenvaluehub.com press Log in > Sign up with the username `gwensharra` and a NEW password.
   Do this first, before anyone else can take the name. Then in the SQL Editor run:
   `update public.profiles set role = 'admin' where lower(username) = 'gwensharra';`
   Log out and back in: you now see Edit, Add item, etc.

What is stored on the server: accounts (passwords are hashed by Supabase), trade ads, catalog edits (prices, tags, demand, stars), items added with Add item, and the Log Update.
Ads can only be read, posted and deleted by logged-in people; you can delete any ad as admin.
Edits and the log are readable by everyone (even logged out) and writable only by the admin. Press Save in the bar at the bottom to publish edits; visitors see them within about 20 seconds, or instantly on refresh.
The first time you open the live site as admin, whatever is already saved in your browser (edits, added items, log) is uploaded automatically.
Still stored per browser: My List / wishlist / recently viewed.

## Fun Fact tab and Members page (no new SQL needed)
- Fun facts: as admin, open an item, press Edit, write one fact per line in "Fun facts", press Apply. They are saved for everyone right away (stored in the same `site_state` table as your other edits, key `facts`). The item card shows them in the new Fun Fact tab.
- Members page (members.html, replaces the Scammers menu entry): shows everyone who has an account, only to logged-in visitors. Click a name for their profile (member number, join date, trade ads posted, latest ads).

## IP address view + max 3 accounts per IP (supabase-setup-33.sql)
Run `supabase-setup-33.sql` in the SQL Editor (after supabase-setup-24.sql).
- Admins and moderators see a member's IP on their profile: Moderation > **IP address** (last seen IP, IP at sign-up, other accounts on the same IP). Nobody else can read IPs.
- Only 3 accounts can be created per IP. The 4th sign-up is refused with "You're not able to make more accounts." If an account still gets created beyond the 3rd (for example by calling the API directly), it is banned automatically and is never signed in.
- Existing accounts count towards the limit with the last IP we saw for them. Admins are never banned.
- IPv6 is counted per /64 block. People on one shared network (school, family, mobile carrier) share the 3 slots.

### Staff tools (supabase-setup-34.sql, run after 33)
- **Members page > "Staff: IPs & bulk ban"** (admins + moderators): every account grouped by the IP it was made from, with "x/3 slots used". Tick several accounts (or "Select all" on one IP), add a reason, press **Ban selected**.
- Banning does not ban the IP, and banned accounts stop counting towards the 3 slots, so that IP can make new accounts again.
- On a member's profile, staff see an **IP address** box (last seen IP, IP at sign-up, other accounts on the same IP).
- An account only has a "last seen" IP after it opened the site once while logged in. Accounts that never did show "IP not recorded".

### Giveaways (supabase-setup-49.sql, run after 48)
- New forum category **Giveaways** (`forum-giveaways.html`). Everyone can see it; only admins and moderators see the **Create a giveaway** button.
- A giveaway gives away **EMG items** (search + pick one or more), a **Robux** amount, a **Ruby** amount, or **Other** (free text), and has an end date/time with a live countdown.
- Each giveaway shows two big circles: who hosts it and what is given away. Moderators can delete a giveaway.
- Upload with the site: `forum.html`, `forum.css`, `forum-giveaways.html`, `giveaways.css`, `giveaways.js`.

### Giveaway invites (supabase-setup-53.sql, run after 51)
- After joining a giveaway, a person gets an **invite link** (wheel window, "Copy my invite link"). Every NEW account that opens it and joins adds **+25%** of a normal entry to the inviter's chance, up to **4 friends** (double chance at most). The wheel draws bigger slices for them, and the winner is picked on the server with the same weights.
- A friend only counts when: the account was made after the link, it is not the same IP / linked account as the inviter, no other counted friend came from the same network, and the connection is **not a VPN or proxy**. These checks run in the database.
- VPN check: the server asks **proxycheck.io** (results kept 7 days). Without a key it allows about 100 new IPs per day. A free key raises that: run `insert into public.gw_settings values ('proxycheck_key','YOUR_KEY') on conflict (key) do update set value = excluded.value;`
- The check needs the **http** extension. The SQL tries to switch it on. If it can't, open Supabase > Database > Extensions, search "http" and enable it. To turn the VPN check off: `insert into public.gw_settings values ('vpn_check','off') on conflict (key) do update set value = excluded.value;`
- Moderators see every blocked or counted invite (with the reason) at the bottom of the wheel window.
- Upload: `giveaways.js`, `giveaways.css`, `forum-giveaways.html`.

## Password reset links (supabase-setup-56.sql)
Run `supabase-setup-56.sql` in the SQL Editor, then upload `reset-password.html`, `profile.js` and `profile.html`.
- Admin or moderator: open a member's profile > Moderation > **Password link** > Create reset link > Copy, then send it to them (Discord, for example).
- The member opens it, chooses a new password and is logged out everywhere. A link works once and expires after 24 hours; a new link cancels the old one.
- Moderators can't make links for admins or other moderators. The same SQL also powers the admin "Reset password" window in the name menu.

## Giveaway timer controls + minimum members (supabase-setup-57.sql)
Run `supabase-setup-57.sql` in the SQL Editor (after 56), then upload `giveaways.js`, `giveaways.css`, `forum-giveaways.html`, `gwbanner.js` and `index.html`.
- Moderators and admins get a **Timer and members** box in the wheel window: Pause / Resume timer, Add time (+10 min, +1 hour, +6 hours, +1 day or your own minutes) and **Minimum members**.
- Pausing freezes the time left. Resuming continues from there. Add time also works while paused.
- Minimum members can be set when creating a giveaway (0 = no minimum) and changed any time. If the timer ends with fewer people than the minimum, the giveaway **waits**: people can still join. As soon as enough joined, the wheel can be spun. Lower the minimum or add time to change that.
- Start now only works when enough members joined. The home banner shows "Paused" or "Waiting for members" for these giveaways.
