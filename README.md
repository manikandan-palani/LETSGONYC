# LetsGo NYC

An ultra-fast guide to everything happening in New York City's five boroughs. It's a static website: no server, no database, nothing to maintain. A free GitHub robot rebuilds it with fresh events **every hour** and hosts it for free.

- **Fast.** The home page is about 20 KB (gzipped) with today's events already inside the HTML, so the first screen appears in one round trip. The rest of the data (about 25 KB for the next 48 hours, about 70 KB for 30 days) loads in the background. It uses system fonts only, has no frameworks and no trackers, and works offline after the first visit.
- **Simple enough for a 7-year-old.** Three questions in big buttons: **When?** (Right now, Today, Tonight, Tomorrow, Weekend, Next 7 days, Pick a day), **Where?** (the five boroughs or 📍 Near me), and **What?** (14 emoji tiles, each showing how many events match). There are also **Free only** and **Good for kids** switches, and search that understands places, venues and topics.
- **Every event card** shows the time, place, borough color, price or **Free**, and a heart to save it. Tap a card for directions, add to calendar, share, and tickets.
- **Money.** It has a shop card (hidden until you have a product; one switch turns it on), an ad space under the shop, and a slim ad banner above "Don't miss". Unsold ad spaces say "This ad space is for sale" with your email. Everything is set in `config/site.json`; see [HOW-TO-SELL.md](HOW-TO-SELL.md).
- **SEO built in.** There are 23 pre-rendered pages (`/brooklyn/`, `/free/`, `/tonight/`, `/this-weekend/`, `/music/` …) with Google "Event" structured data and a sitemap, so people can find them on Google.
- **Dark mode**, works as an installable app (PWA), accessible (keyboard, screen readers, reduced motion).

---

## Where the events come from

| Source | What it adds | Needs a key? |
|---|---|---|
| NYC Open Data: **NYC Parks events** | Hundreds of free park events: fitness, nature, kids, concerts, tours, all five boroughs | No |
| NYC Open Data: **Permitted events** | Street fairs, greenmarkets, holiday markets, tree lightings, parades, Open Streets (lawn closures, construction and sports permits are filtered out) | No |
| **Ticketmaster** Discovery API | Concerts, Broadway, comedy, sports, family shows (thousands of events) | Free key (step 4 below) |
| **SeatGeek** API | More concerts, sports and theater | Free key (optional) |
| **NYU** events calendar | Public talks, performances, exhibitions | No |
| **CUNY** (City College, Brooklyn College, College of Staten Island) | Public campus events | No |
| **Columbia** calendars | Talks and workshops | No |
| **Gothamist**, **BrooklynVegan** RSS | Headlines about things to do (title and link only) | No |

Add more in `config/sources.json`. It supports any **iCal (.ics) feed**, any **RSS event feed**, any WordPress site running **The Events Calendar** (`type: "tribe"`), any **Localist** university calendar, and more Socrata datasets. If a source breaks, the build keeps going with the rest, and `/data/status.json` on your site shows which sources worked.

**About the sites you listed** (DoNYC, Time Out, The Skint, Secret NYC, Oh My Rockness, Resident Advisor, DICE, Pulsd, whatson.nyc and the rest): their terms don't allow copying their listings, so the site links to them in a "More places to look" box instead of scraping them. Once the site has traffic, email them and ask for a feed or a partnership. Many will say yes for the exposure. Then add the feed to `config/sources.json`.

---

## Publish it for free (about 15 minutes)

You need a free GitHub account. You don't need to install anything.

### 1. Create the repository
1. Go to [github.com](https://github.com), sign up or log in.
2. Click **+** (top right) → **New repository**.
3. Name it `letsgo-nyc` (or anything you like), choose **Public** (GitHub Pages is free for public repos), and click **Create repository**.

### 2. Upload the files
1. On the new repo page, click **uploading an existing file**.
2. Drag in **everything inside this folder** (`config`, `scripts`, `src`, `static`, `fixtures`, `test`, `package.json`, `README.md`, `HOW-TO-SELL.md`, `.gitignore`). Don't upload `dist` or `node_modules`.
3. The `.github` folder is hidden on Mac/Windows. Either show hidden files (Mac: `Cmd+Shift+.` in Finder) and drag it in too, or create it by hand: click **Add file → Create new file**, type `.github/workflows/update.yml` as the name, paste in the contents of that file, and commit.
4. Click **Commit changes**.

(If you use git: `git init && git add . && git commit -m "first" && git branch -M main && git remote add origin https://github.com/YOU/letsgo-nyc.git && git push -u origin main`.)

### 3. Turn on GitHub Pages
1. In the repo, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.

### 4. Get your free Ticketmaster key (recommended: it adds thousands of events)
1. Go to [developer.ticketmaster.com](https://developer.ticketmaster.com/) → **Get your API key** → create an account.
2. Open **My Apps**. Copy the **Consumer Key**.
3. In your GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**. Name: `TICKETMASTER_KEY`, value: the key. Save.
4. Optional, same way: `SEATGEEK_CLIENT_ID` (from [seatgeek.com/account/develop](https://seatgeek.com/account/develop)) and `SOCRATA_APP_TOKEN` (free from [data.cityofnewyork.us](https://data.cityofnewyork.us/profile/edit/developer_settings); it makes NYC Open Data faster and more reliable).

### 5. Run it
1. Go to the **Actions** tab. If asked, click **I understand my workflows, go ahead and enable them**.
2. Click **Refresh events and deploy** → **Run workflow** → **Run workflow**.
3. After about 1–2 minutes it turns green. Your site is live at `https://YOUR-USERNAME.github.io/letsgo-nyc/`.

From now on it rebuilds by itself **every hour** (a few minutes past the hour). Every time you change a file on GitHub, it rebuilds too.

### 6. Put in your details
Edit `config/site.json` on GitHub (click the file, then the ✏️ pencil):
- `url`: your site address (from step 5). This is used for Google and the sitemap.
- `name`, `tagline`, `themeColor`: your brand.
- `shop` and `ads`: what you sell and your ad spaces. **[HOW-TO-SELL.md](HOW-TO-SELL.md)** walks through it with copy-paste examples.

### 7. (Optional) Your own domain, about $10 a year
Buy a name (for example at Cloudflare Registrar, Namecheap or Porkbun). In the repo, go to **Settings → Pages → Custom domain**, type it, and follow GitHub's DNS instructions (a `CNAME` record pointing to `YOUR-USERNAME.github.io`). Tick **Enforce HTTPS**. Update `url` in `config/site.json`.

### 8. (Optional) Free visitor stats
Add [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/) or [GoatCounter](https://www.goatcounter.com/). Both are free and don't use cookie banners. Paste their one-line script tag just before `</body>` in `src/index.html`.

### 9. Tell Google
Add your site in [Google Search Console](https://search.google.com/search-console) and submit `https://your-site/sitemap.xml`. The event pages carry schema.org Event data, which can show up in Google's event listings.

---

## Security

It's a read-only site: no logins, no forms, no database, no server code, and no third-party packages (nothing to get hacked through npm). On top of that:
- Each page carries a strict **Content Security Policy**: only the page's own scripts (locked by hash) can run, it can't be put in a frame, and it can't submit forms. If you switch an ad to AdSense, the policy loosens just enough for Google's ad scripts.
- All event text from outside sources is cleaned at build time and escaped again in the browser. Only `http(s)` links are ever turned into links, so a bad feed can't inject `javascript:` links or scripts. A test checks this (`npm test`).
- External links open with `noopener noreferrer`. Visitors' saved events stay in their own browser.
- The GitHub workflow runs with least-privilege permissions, and API keys live in GitHub Secrets and are scrubbed from logs and `data/status.json`. Dependabot keeps the workflow's actions up to date.
- Turn on **Settings → Pages → Enforce HTTPS**, and turn on two-factor login for your GitHub account. That account is the only way anyone could change your site.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer. There are no packages to install.

```bash
npm run dev          # builds with built-in sample data and opens http://localhost:8080
npm run build        # builds with LIVE data (set TICKETMASTER_KEY in your shell to include Ticketmaster)
npm run serve        # serves the last build
npm test             # runs the tests
```

## How it's built

```
config/site.json        brand, ad, shop and "more places to look" links
config/sources.json     every data source (add/remove/disable here)
scripts/build.mjs       fetch all sources → clean → write dist/
scripts/lib/sources.mjs one adapter per feed type (Socrata, Ticketmaster, SeatGeek, RSS, iCal, WordPress, Localist)
scripts/lib/normalize.mjs  borough detection (zip, coordinates, neighborhood names), categories, free and kids flags, duplicate removal
src/core.js             time filters and card HTML, shared by the build and the browser
src/app.js, styles.css, index.html   the website
.github/workflows/update.yml        hourly refresh and free hosting
```

Safety nets: if every source fails in a run, nothing is deployed and the previous version stays live. Events that can't be placed in one of the five boroughs (New Jersey, Long Island, away games, online-only) are dropped. A monthly keep-alive commit stops GitHub from pausing the schedule.
