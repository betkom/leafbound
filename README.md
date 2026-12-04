# Leafbound

Leafbound is a book discovery app with Google sign-in, personalized recommendations, and private reading shelves. Explore trending books, search for titles, read synopses, track reading and ratings, and chat with Leaf, the optional AI reading companion. Accept recommendations to save them to your shelf, or dismiss them to see another pick and keep dismissed books out of future recommendations.

## Run the app

Requires Node.js 22.13 or later.

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create a Google OAuth client with application type **Web application**. Add this authorized redirect URI in Google Console:

   ```text
   http://127.0.0.1:3001/api/auth/google/callback
   ```

   Create `.env.local` in the project root with your client credentials:

   ```dotenv
   APP_ORIGIN=http://127.0.0.1:3001
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   ```

   Keep this file private. Optional settings for the AI companion and other integrations are listed in `.env.example`.

3. Build and start the app:

   ```sh
   npm run build
   npm start
   ```

   Open [http://127.0.0.1:3001](http://127.0.0.1:3001). Reading data is saved locally in `data/leafbound.db`.

For development, run `npm run dev` and open [http://127.0.0.1:5173](http://127.0.0.1:5173). Set `APP_ORIGIN=http://127.0.0.1:5173` and register `http://127.0.0.1:5173/api/auth/google/callback` in Google Console before starting. The browser URL, `APP_ORIGIN`, and registered callback must use the same hostname and port.

## Run tests

```sh
npm test
```

Tests cover recommendations, accept/dismiss behavior, reading profiles, catalog and book details, Google authentication, and HTTP routes. External services are mocked, so tests do not require Google credentials or an AI provider key.

Additional checks:

```sh
npm run typecheck
npm run build
npm run scan:secrets
```
