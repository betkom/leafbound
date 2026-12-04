# Leafbound

A standalone book discovery app with its own email/password accounts, private reading shelves, adaptive recommendations, and optional low-cost AI advice. It runs independently of ChatGPT, using React/Vite and a small Node server with SQLite. No ChatGPT account, Sites service, or OpenAI-hosted agent is required.

## Run

Use Node 22.13 or later:

```sh
npm ci
npm run build
npm start
```

The default server is at `http://127.0.0.1:3001`. `npm run dev` also starts Vite at `http://127.0.0.1:5173`. The server reads `.env.local` and then `.env.ai.local` when present. Use the latter for private OpenRouter settings. Do not copy production credentials into source. Change `PORT` and `HOST` for your deployment, and set `APP_ORIGIN` to the exact browser origin.

SQLite initializes automatically at `data/leafbound.db`, or the path in `DATABASE_PATH`. Keep this directory on a persistent volume and back it up. Run one app instance per SQLite database. Hosted accounts are separate from earlier ChatGPT sign-in identities. Use My Taste → Export reading profile on the previous app, then Import reading profile in this version to transfer your shelf and preferences. Older single-format exports are converted automatically.

## Docker

```sh
docker compose up --build
```

Open `http://localhost:3000`. The named `leafbound-data` volume persists accounts, sessions, and shelves. Set secrets through the deployment host or an ignored environment file, not in the image or Compose source. For a public deployment, use HTTPS and set `APP_ORIGIN` to that HTTPS URL so sessions use secure cookies. The Dockerfile runs as the unprivileged Node user.

`dist/railway-function.mjs` is an optional single-file Bun deployment bundle containing the same server logic and compressed public assets. On Railway, attach a persistent `/data` volume, set `DATABASE_PATH=/data/leafbound.db` and `APP_ORIGIN=https://your-domain`, and run one replica. No account or reading data is embedded in this bundle.

## Cost-conscious AI

The home feed, learning from ratings, filters, and fit explanations use the built-in recommendation engine with no model requests. Leaf makes one bounded model request only when a signed-in reader asks a question and has enabled AI in My Taste. Context is limited to 12 recent ratings/notes and four recent chat messages; responses are capped at 450 output tokens. Identical requests are cached per user for an hour. Each account can ask up to 20 AI questions per hour. There is no managed agent platform or sandbox fee in this implementation; provider usage and app hosting are separate costs.

Supported configurations:

| Provider | `AI_PROVIDER` | `AI_BASE_URL` | Example `AI_MODEL` |
| --- | --- | --- | --- |
| Low-cost hosted OpenRouter | `openrouter` | `https://openrouter.ai/api/v1` | `openrouter/free` |
| Local Ollama | `ollama` | `http://127.0.0.1:11434/v1` | `qwen3.5:4b` |
| OpenAI, optional | `openai` | `https://api.openai.com/v1` | `gpt-6-luna` |
| Another compatible provider | `compatible` | Your provider's HTTPS API root | Your model ID |
| Recommendations without model calls | `off` | Not used | Not used |

Set `AI_API_KEY` server-side for hosted providers. The optional OpenAI configuration can read `OPENAI_API_KEY`; other providers never receive that key automatically. Local Ollama does not need an API key. A local model still uses your hardware and electricity; a hosted app cannot reach an Ollama server on your laptop through its own localhost address. For Docker Desktop, `http://host.docker.internal:11434/v1` is supported for an existing local Ollama server.

The default hosted option uses OpenRouter’s free-model router. It requires your own provider key, has usage limits, and may choose different models between requests. For a fixed paid model, use `google/gemma-3-4b-it` and fund your provider account. Provider pricing and model availability can change. Check [Gemma 3 4B on OpenRouter](https://openrouter.ai/google/gemma-3-4b-it/pricing) or [Qwen 3.5 on Ollama](https://ollama.com/library/qwen3.5:4b). Configure models without rebuilding. No inference credentials are bundled with the app.

Chat sends only the reader's opted-in context to the configured provider. Provider-specific retention terms apply. Local-mode inference stays on the configured local server. Chat is session-local in the browser, while opted-in response caching is stored privately on the app server for one hour.

## Recommendations and collections

Preferred formats support any combination of Paperback, Ebook, and Audiobook. Individual shelf entries record the format actually used. Changing or removing ratings recomputes recommendations. Positive and negative ratings update genre/theme weights, with recent ratings weighted more heavily. Explicit exclusions stay effective. Finished and rated books are omitted from the recommendation feed.

African fiction and African authors are separate selectable collections. The author collection includes memoir and nonfiction as well as fiction. Curated starter books include Chinua Achebe, Chimamanda Ngozi Adichie, Yaa Gyasi, and Trevor Noah. Author classification uses an explicit editorial list and catalog metadata, not guesses from names. Imported books retain their ordinary genre and gain collection membership when verified by that list or suitable subject metadata. Not every African author is in the editorial list yet.

## Catalog and prices

Live search uses Google Books with an Open Library fallback. Saved imported books are stored with the signed-in reader's profile. Optional `GOOGLE_BOOKS_API_KEY` can improve Google quota. The starter collection remains usable if external APIs fail.

Google Books ebook prices are checked by ISBN and country. Broad paperback/audiobook comparisons require a licensed feed. Until connected, the app shows retailer/library search links with clear price and availability labels. It never fabricates prices or claims every store has been checked.

An optional HTTPS `BOOK_OFFERS_URL` accepts GET parameters `isbn` and `country` (`CA`, `US`, `GB`). `BOOK_OFFERS_TOKEN`, when set, is sent as a bearer token only to that configured endpoint. The response contract is:

```json
{"offers":[{"retailer":"Example Books","format":"Paperback","amount":12.99,"currency":"CAD","shipping":0,"url":"https://store.example/book"}]}
```

Supported formats: Paperback, Ebook, Audiobook. Supported currencies: CAD, USD, GBP. Taxes, membership requirements, edition/condition differences, and delivery can change the actual cheapest option. Library links do not guarantee local availability.

## Interface and artwork

Leafbound uses the supplied Karl storybook direction: a signal-yellow canvas, azure globe shapes, charcoal linework, square controls, and a flat illustrated bookshop village. Changa One is self-hosted in `public/fonts` with its OFL license. Arial is used for navigation, form labels, and reading text. The transparent illustration is stored in `public/art/leafbound-bookworld.png`; no external image-generation API is called by the app.

The same light theme covers account screens, discovery, shelves, taste preferences, book details, format comparison, and Leaf conversations. Navigation stays visible on mobile, preferred formats remain independent checkboxes, and selected collections expose their state to assistive technology. Motion respects reduced-motion settings. New image and font assets have explicit HTTP media types in both deployment entry points.

## Verification and secrets

```sh
npm run typecheck
npm test
npm run build
npm run scan:secrets
```

Tests cover recommendation feedback, imported books, multi-format persistence, legacy profile import, African collections, account isolation, sign-up/login/logout, session cookies, cross-origin write rejection, model configuration, and HTTP content types that keep the home page from being downloaded.

Passwords are salted and hashed with scrypt. Only hashes of session tokens are persisted. Sessions expire after 30 days, and authentication attempts are throttled. This version uses local accounts without email verification or automated password-reset email. All profile reads and writes use the authenticated account ID.

Environment files, databases, build output, and runtime state are ignored. `.env.example` contains placeholders only. The secret scan checks working source, staged content, and deployment bundles without printing secret values. Enable the included commit hook in a new clone with `git config core.hooksPath .githooks`.
