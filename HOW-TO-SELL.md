# How to change your shop and ad spaces

Everything you sell lives in one file: **`config/site.json`**. You change it on the GitHub website, press **Commit changes**, and your live site updates by itself in about 2 minutes. You don't need to install anything.

## The 3 money spots

| Spot | Where it shows | Setting in `config/site.json` |
|---|---|---|
| **Shop** (hidden for now) | Top of the right-hand column (on phones: inside the list, after about 14 events) | `"shop"` |
| **Ad under the shop** | Right under the shop card | `"ads"` → `"side"` |
| **Banner above Don't miss** | A slim strip above the "Don't miss" row | `"ads"` → `"top"` |
| (Ad inside the list) | Between events. Switched **off** to keep things clean | `"ads"` → `"list"` |

## Edit it (on any computer or phone)

1. Open your repository on github.com and click **config** → **site.json**.
2. Click the ✏️ **pencil** (Edit this file).
3. Change the text between the quotes (see below).
4. Click **Commit changes…** → **Commit changes**.
5. Open the **Actions** tab. When the newest run has a green ✓ (about 1–2 minutes), refresh your site. If it shows a red ✗, see "If something goes wrong" below.

### Your shop (hidden for now)

The shop card is switched off, so visitors don't see it. The ad space that sat under it moves up to the top of the side column on its own.

**When you have a product, turn it on:**
1. In `config/site.json`, find the `"shop"` block.
2. Change `"enabled": false` to `"enabled": true`.
3. Fill in your product (example below) and commit. The card appears in about 2 minutes, above the side ad space.

**To hide it again**, set `"enabled": false` and commit. Your product text stays saved in the file for next time.

### Fill in what you sell

```json
"shop": {
  "enabled": true,
  "label": "Shop",
  "title": "NYC Holiday Map Poster",
  "text": "18x24 illustrated map of the best holiday lights in all five boroughs.",
  "price": "$25",
  "cta": "Buy now",
  "link": "https://buy.stripe.com/your-real-link",
  "image": "ads/poster.jpg"
}
```

- **link**: where the Buy button goes. The easiest choice is a **Stripe Payment Link** (stripe.com → Payment Links → New). It takes card payments, Apple Pay and Google Pay with no website code. Gumroad, Etsy, Shopify or Amazon links work too.
- **image** (optional): upload a picture to the `static/ads/` folder (in GitHub: open the folder → **Add file → Upload files**) and write its name like `"ads/poster.jpg"`. Any `https://` picture link also works.

### Sell an ad space

While nobody has bought a space, leave it as `"mode": "forsale"`. It then shows **"This ad space is for sale"** with your email so advertisers can contact you. Put your real address in:

```json
"contactEmail": "you@yourmail.com",
```

When someone buys it, switch that spot to `"house"` and fill in their ad:

```json
"top": {
  "mode": "house",
  "title": "Mario's Slice Shop: 2 slices + soda $6",
  "text": "Open late. Show this ad for a free garlic knot.",
  "cta": "See the menu",
  "link": "https://example.com/menu",
  "image": "ads/marios.jpg"
}
```

The **side** spot works the same way. When their time is up, set `"mode"` back to `"forsale"`.

Other modes: `"off"` hides the spot. `"adsense"` shows Google ads once you have an AdSense account. Put your `ca-pub-…` id in `"adsenseClient"` and the slot number in that spot's `"adsenseSlot"`. AdSense needs your own domain name.

**Pricing tip:** start with a flat weekly price for local bars, venues, shows and restaurants (for example $50–$150 a week, depending on traffic). Direct ads usually pay far more than AdSense on a new site. The free analytics in the README tell you how many people visit, which helps you set a price.

## Publish whenever you want

Every commit publishes automatically. To republish without changing anything (for example to pull fresh events right now), go to **Actions → Refresh events and deploy → Run workflow**. Events also refresh on their own every hour.

## If something goes wrong

- **Red ✗ in Actions after an edit:** almost always a typo in `site.json`, like a missing comma between lines or a missing quote. Open the failed run to see the line number, fix it, and commit again. Your live site keeps showing the last good version until then, so visitors never see a broken page.
- **Rules of the file:** every text value is in "double quotes", lines inside a `{ }` block are separated by commas, and the last line in a block has no comma.
- **Picture not showing:** check the file name matches exactly (capital letters count, no spaces: use `my-ad.jpg`, not `my ad.jpg`), and that it's inside `static/ads/`.
