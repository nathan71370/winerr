<div align="center">

<img src="public/icons/icon-192.png" width="96" alt="" />

# Winerr

**Your wine cellar: every bottle, where it lies, and when to open it.**

Keep track of the wines you own, the ones you drank and what you thought of them, on your own server.

[![CI](https://github.com/nathan71370/winerr/actions/workflows/ci.yml/badge.svg)](https://github.com/nathan71370/winerr/actions/workflows/ci.yml)
[![Docker image](https://github.com/nathan71370/winerr/actions/workflows/docker.yml/badge.svg)](https://github.com/nathan71370/winerr/actions/workflows/docker.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-black)](LICENSE)

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="40"></a>

</div>

![The cellar: bottles in stock, what they cost and are worth, and each wine with its drink window and score](docs/screenshots/cellar.png)

## What it does

- **Your cellar at a glance**: bottles and wines in stock, what you paid, what it is worth today. Search by name, region or grape; filter by colour, region and drink window; sort by vintage, price, score or "drink before".
- **Add a bottle in a few seconds**: type a name and pick it from the built-in catalogue, or take a photo of the label and let the AI read it. Details (region, grapes, colour) can be filled in from the web. Halves, magnums and jeroboams are handled.
- **Racks**: draw your own racks (grids or diamonds, side by side or stacked), give each bottle a compartment, and find it again from the wine's page.
- **Drink windows**: each wine is too young, at its peak, to drink soon or past it, so nothing is forgotten at the back.
- **Market price**: an estimate per wine, refreshed in the background, with its history over time.
- **Scores and tasting notes**: a score out of 5 and your notes for each wine, kept after the last bottle is gone.
- **Bottle photos**: found on the web when a bottle is added, replaceable with your own. Click a photo on a wine's page to see it at full size.
- **Expert ratings**: the score a critic or a guide published for a wine (/100 or /20), looked up on the web by itself or typed in by hand, always shown with who gave it and a link to the source.
- **With this dish**: write what you are cooking tonight and get up to three bottles from your own cellar that go with it, the ones at their peak first.
- **To buy again**: once the last bottle of a wine is gone, mark it; a list gathers these wines with the last price you paid and your score, to open at the wine shop.
- **What do we open?**: pick a colour and a price not to go over, and a bottle is drawn from your cellar among the ones at their peak, with the rack it sits in; "Another one" draws again.
- **Several people, one instance**: everyone signs in and has their own cellar, racks, reviews and AI keys.
- **MCP server**: plug an assistant such as Claude into your cellar, to look things up, add or drink a bottle by talking (see [MCP server](#mcp-server)).
- **In English or French**, light and dark themes, designed for phones, installable as an app.

| A wine's page | Racks |
| --- | --- |
| ![A wine's page: drink window, market price over time, score out of 5 and tasting notes](docs/screenshots/wine.png) | ![Two racks and a diamond shelf, each compartment coloured by the wine it holds, and the bottles still to store](docs/screenshots/racks.png) |

| Dark theme | On a phone |
| --- | --- |
| ![The cellar in the dark theme](docs/screenshots/dark.png) | <img src="docs/screenshots/phone.png" width="320" alt="The cellar on a phone, with the navigation bar at the bottom" /> |

## Install

You need Docker, and an **OpenID Connect provider** for sign-in (Authentik, Keycloak, Pocket ID, Authelia…): Winerr has no passwords of its own (see [Sign-in](#sign-in)).

The image is prebuilt for `linux/amd64` and `linux/arm64`, and published as `ghcr.io/nathan71370/winerr`: nothing to clone or build. Winerr needs a PostgreSQL database next to it, so it is started with Docker Compose:

```bash
curl -O https://raw.githubusercontent.com/nathan71370/winerr/main/compose.yaml
curl -o .env https://raw.githubusercontent.com/nathan71370/winerr/main/.env.example
# fill in .env, then
docker compose up -d
```

Then open http://localhost:3000. The database schema is created and migrated by the app itself when it starts.

Behind Traefik, add [`compose.traefik.yaml`](compose.traefik.yaml): it stops publishing the port and routes `WINERR_HOST` to the app.

```bash
docker compose -f compose.yaml -f compose.traefik.yaml up -d
```

To build the image from source instead of pulling it, clone the repository and add [`compose.build.yaml`](compose.build.yaml) (`docker compose -f compose.yaml -f compose.build.yaml up -d --build`).

> [!IMPORTANT]
> As soon as Winerr is reachable from outside your machine, serve it over **https** behind a reverse proxy and set `APP_URL` to its public address.

All the data lives in the PostgreSQL volume `winerr_pgdata`: back it up (for example with `docker compose exec db pg_dump -U winerr winerr`), together with your `AUTH_SECRET`.

### The catalogue

Name search when adding a bottle reads a reference catalogue, empty at first. Fill it once:

```bash
docker compose --profile seed run --rm seed
```

This loads the wines of the public [Wine Enthusiast reviews dataset](https://www.kaggle.com/datasets/zynicide/wine-reviews) (130,000 reviews). If you have an export of the [Liv-ex LWIN](https://www.liv-ex.com/lwin/) database, load it on top:

```bash
docker compose --profile seed run --rm -v ./lwin.csv:/lwin.csv seed pnpm db:seed:lwin /lwin.csv
```

Without a catalogue, bottles can still be typed in by hand or added by photo.

## Configuration

Everything goes in `.env` (template: [`.env.example`](.env.example)).

| Variable | Default | Role |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | required | Password of the bundled database |
| `AUTH_SECRET` | required | Encryption key of the per-user AI keys (`openssl rand -base64 32`). **Never change it**: every stored key would become unreadable. It does not sign sessions |
| `APP_URL` | `http://localhost:3000` | Public address of the app |
| `OIDC_ISSUER` | required | Your OpenID Connect provider |
| `OIDC_CLIENT_ID` / `OIDC_CLIENT_SECRET` | `winerr` / required | This app's client there |
| `OIDC_SCOPES` | `openid profile email` | Scopes asked for |
| `OIDC_ALLOWED_GROUPS` | everyone | Comma-separated groups allowed in, when the provider does not already restrict the client |
| `HOME_URL` | — | Address of a start page listing your apps: a home button in the header leads there. No button without it |
| `WINERR_HOST` | — | Host name served, with `compose.traefik.yaml` |
| `WINERR_PORT` / `POSTGRES_PORT` | `3000` / `5432` | Ports published on the host (the database on localhost only) |
| `PRICE_REFRESH_DAYS` | `30` | Age after which a market price is estimated again |
| `ANTHROPIC_MODEL` / `MISTRAL_MODEL` / `GEMINI_MODEL` | built-in | Pin a model for the whole instance |

## Sign-in

People sign in through your OpenID Connect provider, with [oidc-app-auth](https://github.com/nathan71370/oidc-app-auth) (authorization code + PKCE, session in an encrypted cookie of this app only).

- Register a client at the provider with the redirect URI `<APP_URL>/auth/callback` and the post-logout redirect URI `<APP_URL>/`. Who may sign in is decided there, or with `OIDC_ALLOWED_GROUPS`.
- Each person gets a local account, found by the provider's subject, or the first time by email (case-insensitive). The scope `email` is therefore required, and the provider's addresses must be trustworthy.
- **Settings** links to `/auth/account`, which sends the person to the provider's own account page and back. It works with a provider that announces that page as `account_endpoint` in its discovery document; with any other provider the route answers 404.
- If the provider does not answer when a session must be renewed, pages show `/auth-error` rather than looping through sign-in.

## AI

Reading a label from a photo, filling in details from the web, drink windows and market prices run on **each user's own API keys**, entered in the app under **Settings** and stored encrypted (AES-256-GCM). Nothing is configured on the server, and an account without keys still works fully by hand.

| Provider | Cost | What it covers |
| --- | --- | --- |
| **Claude** ([Claude Console](https://platform.claude.com)) | Paid, the most accurate | Everything, with one key: Claude searches the web itself. A lookup costs a few cents on the default model, `claude-opus-5-6` |
| **Mistral** ([console.mistral.ai](https://console.mistral.ai)) | Free, no card | Labels and drink windows. Web details and market prices need a Tavily key as well |
| **Gemini** ([Google AI Studio](https://aistudio.google.com)) | Free tier not available to apps served from the EU | Same as Mistral |
| **Tavily** ([tavily.com](https://tavily.com)) | Free, no card | Web search for Mistral and Gemini, and bottle photos for every provider |

**Bottle photos** are fetched by the server when a bottle is added (from the form, the MCP server or an import), and for the whole cellar when AI settings are saved. They come from Tavily's image search; with Claude, the candidates are looked at and only a photo of the right wine is kept. Without a Tavily key, Claude falls back on the pages its own search finds, which works less often: most wine shops refuse requests that come from a server. A wine without a photo shows a drawn bottle in its colour.

**Expert ratings** are looked up when a wine is added, in the background for the wines already in a cellar, and on request on a wine's page (Claude's web search, or Tavily + Mistral). A wine without a published score is searched again after six months. When only another vintage was rated, that score is kept and its year is shown. A rating is kept only when it comes with a page the search really returned (and, with Tavily, when that page's extract shows the score), so it can always be checked by following the link; otherwise nothing is stored and the rating can be typed in by hand. Like photos and prices, ratings are shared between accounts.

**With this dish** asks the provider chosen in the settings (any of the three, no web search). The model is sent the dish and a numbered list of the wines in stock, and answers with numbers from that list: anything else in its answer is dropped, so it can only suggest bottles that are really in the cellar. Nothing is stored.

**Market prices** are shared between accounts: once anyone's keys have produced a quote for a wine, everyone who holds it sees it. The background refresh quotes each user's wines with their own keys.

## MCP server

Winerr serves a [Model Context Protocol](https://modelcontextprotocol.io) server at `/mcp` (streamable HTTP, stateless), so an assistant can read a cellar and keep it up to date.

| Tool | What it does |
| --- | --- |
| `get_cellar` | The bottles, with filters |
| `get_wine` | One wine: its sheet, your bottles of it, your review |
| `get_stats` | Counts, value, breakdowns |
| `add_bottle` / `update_bottle` / `remove_bottle` | Manage bottles |
| `drink_bottle` | Mark a bottle as drunk |
| `rate_wine` | Score and tasting notes |
| `fetch_missing_photos` | Search for the photos and drink windows still missing |

Each person creates their own token under **Settings → Assistant (MCP)**. It is shown once; only its SHA-256 is stored. A token opens `/mcp` only, and only its owner's cellar. `/mcp` is not behind the sign-in redirect, the token is the authentication:

```bash
claude mcp add --transport http winerr https://your-host/mcp --header "Authorization: Bearer winerr_…"
```

## Development

Node.js 26 and pnpm (the version in `package.json`).

```bash
pnpm install
cp .env.example .env     # then fill it in
docker compose up -d db  # PostgreSQL on localhost:5432
pnpm dev                 # http://localhost:3000, migrations run at start
```

To look at the app without an identity provider, set `AUTH_MODE=none` in `.env`: there is no sign-in and everyone is the same local person. It is refused in production unless `ALLOW_NO_AUTH=1` is set too.

| Command | |
| --- | --- |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm lint` / `pnpm typecheck` | ESLint, TypeScript |
| `pnpm build` | Production build |
| `pnpm db:generate` | Create a migration after changing `src/db/schema.ts` |

Built with Next.js 16 (App Router, standalone output), React 19, PostgreSQL and Drizzle ORM. `AGENTS.md` holds the notes coding assistants read before touching the code.

Contributions are welcome: open an issue to discuss it, then a pull request with its tests.

## Support

Winerr is free and stays that way. If it is useful to you, you can buy me a coffee.

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>

## License

[MIT](LICENSE). The wines shown in the screenshots are made up.
