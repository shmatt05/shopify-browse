# Shopify Browser rehaul: design

**Date:** 2026-12-29
**Status:** Approved 2026-12-29, with the emphasis on ways of browsing 260

## Intent

A personal tool, occasionally shared with friends, for three jobs:

1. Browse 260 Sample Sale's online sales.
2. Build carts.
3. Know which in-person sales are on now and coming up.

A secondary path loads any other Shopify store by its own web address, on demand.

The existing app grew from a generic table viewer. It has a 2,000-line script, no
events schedule, a cart that is lost on refresh, and a full sequential catalog
download on every visit.

## Goals

- Opening the app shows current 260 products quickly, with real filters.
- In-person sales show city, dates, hours and address without visiting 260's site.
- A cart survives refreshes and can be sent to a friend as a link.
- Other stores work from a pasted address such as `kith.com`.
- It works well on a phone.

## Non-goals

- Accounts, payments, or placing orders. Checkout happens on the store's site.
- Refreshing or saving data for other stores on a schedule.
- Alerts, price history, or restock tracking.

## Anti-goals

- A bill, or a server that needs looking after.
- Showing stale or partial data as if it were current and complete.

## Decided by the user

- Full rehaul of UI, backend and code, landed on `main`, then deployed.
- Backend: a scheduled job that keeps 260 updated (approach 1 below).
- Two paths: one for 260 Sample Sale, one for a one-time load of a custom store.
- Custom stores are usually opened by their `.myshopify.com` address, which the user
  finds themselves.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **1. Scheduled GitHub job (picked)** | Free, no server. Events can be slightly out of date. |
| 2. Firebase Functions | Fetched on demand. Needs a card on the project and more upkeep. |
| 3. Cloudflare or Vercel | Live backend on a free tier. New address, account and migration. |

## Facts measured on 2026-12-29

- 260's catalog: 4,486 products, 3,837 with something in stock.
- `products.json` sends `Access-Control-Allow-Origin: *` when an `Origin` header is
  present, so normal `fetch` works and JSONP can go.
- Pages are about 1.1 MB, or 115 KB compressed. The whole catalog loaded in about
  2.3 s with 6 parallel requests.
- 260's events pages send no such header, so a browser on our site cannot read
  them. This is why a job is needed.
- The events listing has 17 in-person sales, each card carrying `data-url`,
  `data-status`, `data-market`, a title and an image. The Hugo Boss sale page has an
  `<event-calendar>` element with ISO start and end dates, address and hours.
- Custom domains worked for Kith, Allbirds, nununu, Alo Yoga and Steve Madden.
  Gymshark returned 403 and SKIMS 404, so some stores will not load.
- After roughly 100 test requests from one machine in a short time, Shopify answered
  every `products.json` request, on three different stores, with a 403 "Verifying your
  connection" page. A background fetch cannot complete that check. The exact trigger
  and duration are unknown.
- Not verified, because of that block: how deep paging goes. Shopify is believed to
  stop at 100 pages, or 25,000 products.
- The GitHub repo is public. Files served from `raw.githubusercontent.com` are
  readable cross-origin and cached for 5 minutes.
- NUNUNU and The Style Vault currently have no products in 260's catalog.

## What the user sees

```
 260 BROWSER    [Shop]  Events   Other store             Cart (3)
 ----------------------------------------------------------------
 Search...      Brand v  Type v  Size v  Color v  Price v
 [In stock x] [Montce x]                 312 items   Newest v
 +--------+ +--------+ +--------+ +--------+
 | photo  | | photo  | | photo  | | photo  |
 +--------+ +--------+ +--------+ +--------+
 Montce     Montce     Montce     Montce
 Bikini top ...
 $48  $160  -70%

 Events            All cities v
 ON NOW
   Hugo Boss    NYC Flagship   until Sun Jan 3   Today 11-7   261 Fifth Ave
   MCM          NYC 468        until Sun Jan 3   ...
 COMING UP
   Todd Snyder  NYC Flagship   opens Wed Jan 13
 JUST ADDED (3 days)
   Perfect Moment line pass, Flagship    added Dec 22
```

### Shop (`/`)

- Always 260 Sample Sale.
- Photo grid by default, with a compact list view for people who liked the table.
- Filters: search, brand, type, size, color, price, in stock (on by default).
  AND across groups, OR within a group. Size, color and stock must match on the
  same variant. Filters live in the URL, so any view can be bookmarked or shared.
- Sort: newest, price, biggest discount, title.
- Quick view: photo gallery, variant choice, add to cart, link to the store page.
- A brand overview replaces the Vendor Report: count and newest date per brand.
- Export HTML stays and exports the current filtered view.

#### Ways of browsing 260 (added on approval)

The user asked for the most care here. What the catalog looks like, and the answer:

| In the data | In the app |
|---|---|
| Each color is a separate product | One card per style, with a swatch per color |
| 664 color names | 14 color families, exact name still shown |
| 160 size labels | Cleaned up and grouped: clothing, numeric, shoes, kids |
| 152 types | About 14 categories, exact type still filterable |
| `Women`, `Womens`, `Men`, `Kids`, `Girls` in titles | One department filter |
| Price-tag placeholders, passes, shipping insurance | Kept out of the shop |
| `event_montce_dec_26` tags | Links products to their sale |

- **Discover (`/`)**: sales as photo tiles (open now, opening soon), departments and
  categories, price shelves, biggest markdowns, newest arrivals.
- **Browse (`/browse`)**: everything, with all filters. Large, grid and list views.
- **My sizes**: pick sizes once; one switch applies them everywhere.
- **New in**: arrivals grouped by the day they were added.
- **Saved**: heart an item to keep it in a list on this device.
- Products whose sale has not opened yet are labelled with the opening date.

### Events (`/events`)

- On now, coming up, and online sales, filterable by city. The city is remembered.
- Dates, hours, address with a map link, add to calendar, link to 260's page.
- "Shop this brand" appears only when that brand has products online now.
- "Just added" keeps today's report: event-type products added in the last 3 days.
- Shows when the schedule was last updated, with a warning if over 24 hours old.

### Other store (`/store/<address>`)

- Built around the `.myshopify.com` address: `some-store`, `some-store.myshopify.com`
  and a full URL all work. A public domain such as `kith.com` works too.
- If a public domain fails, the message suggests trying the `.myshopify.com` address.
- Recently opened stores are remembered in the browser, so an address only has to be
  found once. Only the address is kept in that list, and entries can be removed.
- Loads once on demand, with progress and a stop button. Same grid, filters and
  cart as Shop. A Reload button fetches again.
- If a store blocks access or isn't Shopify, it says so plainly.

### Cart

- One cart per store, saved in the browser, with quantities.
- "Copy link for a friend" opens the same cart in this app with current prices and
  sold-out items marked. "Checkout" opens the store's own prefilled cart.

## How it works

- **Frontend:** Vite, TypeScript and React, built to static files on Firebase
  Hosting. Filtering, sorting, parsing and cart logic are plain functions, separate
  from the UI. The tested logic on the `nununu-browser` branch is the starting point.
- **Catalog:** fetched by the browser and cached in IndexedDB. A return visit shows
  the cached copy at once, labelled with its age, and refreshes it if it is over 5
  minutes old. An open tab does the same when refocused. Refresh is always available.
- **Pull limits:** no cap of ours on product count; loading runs until the store has
  no more. Speed is limited instead: 3 pages at a time, 250 products each. A network
  error is retried once. On a 403 or 429 the app stops at once, keeps what it has,
  labels it incomplete, and offers to try again later.
- **Events job:** a GitHub Action runs hourly. It reads 260's in-person and online
  listings. Sale pages are read one at a time, only when new or once a day. It
  validates the result and replaces the single file on a separate `data` branch, so
  the "checked" time is always real and history doesn't pile up. The app reads it from
  `raw.githubusercontent.com`. No secrets are needed.
- **Job failure:** if a fetch fails or the listing parses to zero sales, the last
  good file stays and the run is marked failed.
- **Status and time:** "on now" is worked out in the browser from the dates, in the
  sale city's time zone.
- **Safety:** store content is always rendered as text, never as HTML. Store
  addresses are validated before use.

## Risks

- **260 may block GitHub's servers.** The bot check seen in testing makes this a real
  possibility. It gets tested first, before other work. If blocked, stop and choose
  again with the user; do not try to get around the check.
- **Shopify may challenge a visitor's browser.** The cache and slower loading make
  this less likely, and the app says what happened when it occurs.
- **Some `.myshopify.com` addresses redirect to the public domain.** Whether a browser
  `fetch` survives that redirect is untested. Check it early; if it does not, keep the
  current app's JSONP method as the fallback for those stores.
- **260 may redesign its events page.** Parser tests use saved copies of the pages.
  A break shows as a failed run and an age warning.
- **GitHub can pause scheduled jobs** on public repos with no activity for 60 days.
  The age warning makes this visible.

## Landing and deploying

1. Commit the uncommitted lightbox work on `feature/net`.
2. Bring `feature/net` and `nununu-browser` into `main`, keeping their history.
3. Build the rehaul on `main` and remove what it replaces, including `shopify.js`.
4. Leave `analysis/` out of git. The repo is public, and the folder holds large
   scraped data and a third-party key.
5. Push `main`, check a Firebase preview, then deploy to shopify-browse.web.app.
   Firebase keeps the previous release for rollback.

## Testing

- Unit tests, written first, for filters, sorting, address parsing, catalog loading,
  the events parser, event status, and cart links.
- A browser check of all four areas at desktop and phone sizes, on the preview and
  again on the live site.

## Deliberately dropped

- The separate nununu page, which never went live. The brand has nothing on 260 right
  now. The brand filter covers it if it returns, and `/store/www.nununuworld.com`
  opens its own store.
- The automatic "The Style Vault" filter and the raw JSON button.

## Left to the builder

Visual details, component structure, the color map, and exact copy.
