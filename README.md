# Winerr

Self-hosted wine-cellar tracking web app.

## Stack
Next.js 16 (App Router, standalone) · PostgreSQL · Drizzle ORM · limperiam-auth (SSO) · Vitest. Package manager: **pnpm**.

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
across deployments**: it no longer signs sessions, but changing it makes every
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

## Sign-in (limperiam-auth)
There are no accounts, passwords or registration in winerr any more: sign-in is
delegated to **limperiam-auth** (`auth.limperiam.com`), the single sign-on
shared by every `*.limperiam.com` app, through
[limperiam-auth-client](https://github.com/nathan71370/limperiam-auth-client).

- Access is granted from the SSO's `/admin`: the catalogue card with slug
  `winerr` (or `AUTH_APP_SLUG`) must be opened to the person's groups. Admins
  always get in; everyone else lands on `/forbidden` until then.
- Existing accounts are matched by email (case-insensitive), so every cellar,
  cave, review and AI setting keeps its owner. The display name is the SSO
  pseudo. `users.password_hash` is simply no longer used.
- If limperiam-auth doesn't answer, pages redirect to `/auth-error` rather than
  to a sign-in page served by the service that is down.

| Variable | Default | Role |
|---|---|---|
| `AUTH_INTERNAL_URL` | `http://limperiam-auth:3000` | Session checks, over the `traefik` Docker network |
| `AUTH_PUBLIC_URL` | `https://auth.limperiam.com` | Sign-in / sign-out, browser side. Must be https (Secure cookie) |
| `AUTH_APP_SLUG` | `winerr` | This app's slug in the SSO catalogue |
| `AUTH_SECRET` | — (required) | Encryption key of the per-user AI settings — see above |

`AUTH_TRUST_HOST` and `REGISTER_EMAIL_WHITELIST` are no longer used.

Installing: `limperiam-auth-client` comes from its Git repository and is
compiled at install time — `pnpm-workspace.yaml` lists it under
`onlyBuiltDependencies`, without which pnpm 10 skips that step and the package
installs empty.
