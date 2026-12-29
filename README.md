# 260 Browser

A fast, personal browser for [260 Sample Sale](https://260samplesale.com): what's online, what's on in person, and carts you can send to friends. It opens any other Shopify store too.

Live at https://shopify-browse.web.app

## What it does

| Page | For |
|---|---|
| **Discover** `/` | Sales open now and opening soon, categories, price shelves, big markdowns |
| **Browse** `/browse` | Everything, with filters for brand, size, color, price and more. Large, grid and list views |
| **New in** `/new` | Arrivals by day and brand |
| **Passes** `/passes` | Every pass you can still get: where, which days, open time slots, newest first |
| **Events** `/events` | In-person sales by city: calendar, hours, addresses |
| **Saved** `/saved` | Hearted items, kept on this device |
| **Other stores** `/store/some-store.myshopify.com` | Any Shopify store, loaded on demand |
| **Shared cart** `/cart/<store>?items=<variant>:<qty>` | A cart somebody sent you, with live prices and stock |

Filters live in the URL, so any view can be bookmarked or shared.

## How it works

- **Products** are fetched by the browser from the store's public `products.json`, 250 at a time and 3 pages at once. There is no cap on how many. If the store refuses, loading stops and the list is marked incomplete. 260's catalog is kept in IndexedDB and refreshed when it is over 5 minutes old.
- **Events** can't be read by a browser, so a [GitHub Action](.github/workflows/events.yml) reads 260's public events pages hourly and publishes `events.json` to the `data` branch.
- **Nothing is hardcoded to a brand.** `src/lib/taxonomy.ts` sorts types, colors and sizes by rules.

There is no server, no account and no secret.

## Working on it

```bash
npm install
npm run dev        # local server
npm test           # unit tests
npm run build      # type check and build to dist/
npm run events -- events.json   # run the events job locally
```

Deploy:

```bash
npm test && npm run build
firebase hosting:channel:deploy preview   # check it first
firebase deploy --only hosting
```

`src/lib` holds the logic, free of React and covered by tests. `src/app` holds state, `src/components` and `src/pages` the interface, `scripts/events` the scheduled job.

## If something breaks

- **Events look old:** open the Actions tab. If "Refresh 260 events" fails, 260 probably changed its page, and `scripts/events/parse.ts` needs updating. GitHub also pauses scheduled jobs after 60 days without activity; re-enable it there.
- **"The store is refusing requests":** Shopify limits bursts. Wait a while.
