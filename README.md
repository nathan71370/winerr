# Winerr

Self-hosted wine-cellar tracking web app.

## Stack
Next.js 16 (App Router, standalone) · PostgreSQL · Drizzle ORM · OpenID Connect sign-in · Vitest. Package manager: **pnpm**.

## Develop
```bash
pnpm install
cp .env.example .env   # then fill in values
pnpm db:migrate        # requires a running Postgres (see compose.yaml)
pnpm dev
```

## Test
```bash
pnpm test
```

## Deploy
Built as a Docker image and run via Docker Compose (`compose.yaml`), managed through Komodo. Point a Komodo Stack at this repo — it reads `compose.yaml` by default. See `docs/superpowers/` for the design spec and implementation plan.

Migrations run automatically on server boot (`src/instrumentation.ts`), so a fresh deploy self-applies the schema — no manual `pnpm db:migrate` step is needed (that command remains available for local development).

## AI (per account)
Photo label identification, web enrichment, drink-window estimates and market
quotes run on **each user's own API keys**, configured in the app under
**Réglages** (`/settings`) — not via environment variables. Keys are stored
encrypted (AES-256-GCM derived from `AUTH_SECRET`). **Keep `AUTH_SECRET` unchanged
across deployments**: it does not sign sessions, but changing it makes every
stored key undecryptable.

- **Provider — Claude (paid, the most accurate):** a key from the
  [Claude Console](https://platform.claude.com) covers label reading, drink
  windows, web details and market quotes: Claude searches the web itself. Each lookup is one API call with web search (a few cents on the
  default model, `claude-opus-5-5`; set `ANTHROPIC_MODEL` to change it).
- **Provider — Mistral (free, recommended in the EU):** get a free key at
  [console.mistral.ai](https://console.mistral.ai) (no card). Gemini is also
  supported but its free tier is unavailable for EU-served apps (paid in
  Europe); get a key at [Google AI Studio](https://aistudio.google.com).
- **Tavily** (free, no card — [tavily.com](https://tavily.com)): required for
  bottle photos, web enrichment and market quotes, together with a Mistral key.

**Bottle photos** are fetched by the server whenever a bottle is added — from
the form, the MCP server or an import — and for the whole cellar when AI
settings are saved (or with the MCP tool `fetch_missing_photos`). They come
from Tavily's image search; with Claude as the provider, Claude looks at the
candidates and keeps the one that shows the right wine, or none. Without a
Tavily key Claude falls back on the pages its own search finds, which works
less often: most wine shops refuse requests that come from a server. A wine
with no photo shows a drawn bottle in its colour; a search that found nothing
is not run again by itself. On a wine's page a photo can be replaced with
one's own, removed, or searched for again.

Without keys, an account still works fully for manual entry and name search —
the photo/enrichment blocks link to `/settings` instead, and drink windows
show "—". Market quotes are shared catalog data: once any account has produced
a quote for a wine, every holder sees it. The background price refresher sweeps
per user, quoting each user's in-cellar wines with their own keys
(`PRICE_REFRESH_DAYS`, default 30, stays a global env setting).

## Assistant access (MCP)
Winerr serves a [Model Context Protocol](https://modelcontextprotocol.io) server
at `/mcp` (streamable HTTP, stateless), so an assistant such as Claude can read
a cellar and keep it up to date: `get_cellar`, `get_wine`, `add_bottle`,
`update_bottle`, `drink_bottle`, `remove_bottle`, `rate_wine`, `get_stats`, `fetch_missing_photos`.

Each user creates their own token under **Settings → Assistant (MCP)**. It is
shown once; only its SHA-256 is stored. A token opens `/mcp` only, and only its
owner's cellar. `/mcp` sits outside the SSO redirect — the token is the
authentication — so send it as `Authorization: Bearer <token>`:

```bash
claude mcp add --transport http winerr https://your-host/mcp --header "Authorization: Bearer winerr_…"
```

## Interface
House design system (neutral black and white, Bricolage Grotesque + Figtree,
light and dark, the score as the one coloured element), in French and English:
the device language by default, the header button to switch.

## Sign-in (OpenID Connect)
Winerr has no passwords or registration of its own: people sign in through
your OpenID Connect provider, with
[oidc-app-auth](https://github.com/nathan71370/oidc-app-auth) (authorization
code + PKCE, session in an encrypted cookie of this app only).

- Register a client at the provider with the redirect URI
  `<APP_URL>/auth/callback` and the post-logout redirect URI `<APP_URL>/`.
  Who may sign in is decided there (or with `OIDC_ALLOWED_GROUPS`).
- Each person gets a local account, found by the provider's subject. The
  first time, an existing account is matched by email (case-insensitive), so
  every cellar, cave, review and AI setting keeps its owner; the scope `email`
  is therefore required, and the provider's addresses must be trustworthy.
  The display name follows the provider. `users.password_hash` is unused.
- If the provider doesn't answer when a session must be renewed, pages show
  `/auth-error` rather than looping through sign-in.

| Variable | Default | Role |
|---|---|---|
| `APP_URL` | — (required) | Public address of the app |
| `OIDC_ISSUER` | — (required) | The OpenID Connect provider |
| `OIDC_CLIENT_ID` / `OIDC_CLIENT_SECRET` | — (required) | This app's client there |
| `OIDC_SCOPES` | `openid profile email` | Scopes asked for |
| `AUTH_SECRET` | — (required) | Encryption key of the per-user AI settings — see above |
