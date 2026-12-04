# Leafbound

A personal book discovery app with a signed-in reading shelf, adaptive taste profile, AI book advice, and format comparison.

## Run locally

Use Node 22.13 or later. Install with `npm run install:ci`, run checks with `npm run typecheck` and `npm test`, then build with `npm run build`.

The app uses the Sites Vinext starter and Cloudflare D1. After the first build, apply the two migrations in order to the local database using the starter's Wrangler command:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_sad_ego.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_regular_thaddeus_ross.sql
npm run dev
```

Development sign-in at `/signin-with-chatgpt?return_to=/` creates a local test identity. Hosted identity is provided by Sites, and all user-owned reads and writes are scoped to that identity.

## Personalization

The discovery feed ranks a curated starter collection and books saved from live Google Books search. Explicit genre and mood preferences contribute initial weights. Star ratings update genre and theme weights, including negative evidence from dislikes. More recent ratings receive slightly more weight. Completed and rated books are excluded from discovery. Removing or changing a rating immediately recomputes the profile. Rankings are not calibrated probabilities and are not shown as match percentages.

Imported books have genre metadata but no inferred theme tags. Recommendations disclose this lower level of detail. Written notes are available to AI advice when the reader opts in; the automatic ranking uses ratings, genres, and curated themes. Reading format is saved per book. This is content-based personalization, not language-model fine-tuning or collaborative filtering.

## AI and privacy

Set `OPENAI_API_KEY` only in the ignored `.env.local` file for local development and as a secret through Sites for production. Never commit credentials. Optional `OPENAI_MODEL` defaults to `gpt-6-luna`. The local Vite configuration loads the key only during development; production reads it from the Worker environment. No API key is shipped in client assets or build configuration.

Each reader must opt in under My Taste before a conversation sends preferences, ratings, notes, and recent chat turns to OpenAI. The Responses API request uses `store: false`. Without opt-in or when AI is unavailable, Leaf uses the local recommendation algorithm and identifies that mode. Chat is kept in the current browser session, not written to the database. Readers can export their profile or remove books and their ratings.

## Catalog and prices

Search calls Google Books on the server and falls back to Open Library when Google is unavailable. The starter collection remains usable when Google Books is unavailable or rate limited. Saved imported books are persisted with the user's profile. Optional `GOOGLE_BOOKS_API_KEY` can increase quota.

Google Books ebook retail prices are requested by ISBN and country. No live price is fabricated. Prices for paperback and audiobook stores require a licensed provider. Until connected, the app shows direct store-search and library links with explicit unverified price and availability labels.

An optional HTTPS `BOOK_OFFERS_URL` accepts GET parameters `isbn` and `country` (`CA`, `US`, `GB`). If `BOOK_OFFERS_TOKEN` is configured, the server sends a bearer token to that endpoint. Return:

```json
{"offers":[{"retailer":"Example Books","format":"Paperback","amount":12.99,"currency":"CAD","shipping":0,"url":"https://store.example/book"}]}
```

Supported formats: `Paperback`, `Ebook`, `Audiobook`. Supported currencies: `CAD`, `USD`, `GBP`. Invalid offers and foreign currencies are excluded. Comparison is limited to connected sources; taxes, memberships, delivery, condition, and edition differences may change the actual cheapest option. The app does not claim to have compared every retailer or to know library availability.

## Deployment

The Sites hosting manifest provisions D1 and applies the schema migrations before publishing the Worker. The initial Site is owner-private. Opening access to other readers is a separate explicit hosting change.

Only application source, sanitized example configuration, schema migrations, and the lockfile belong in version control. Environment files, dependencies, databases, build output, runtime state, and exports are ignored. Review staged content and run `npm run scan:secrets` before source synchronization. The included pre-commit hook scans both staged content and build output. Enable it in a new clone with `git config core.hooksPath .githooks`.
