# Twiggy Genie

Food ordering for AI assistants: a commerce API, a remote MCP server, and Genie, a web chat agent that uses the same MCP tools.

- **Chat app:** `https://twiggy-genie-one-kohl.vercel.app`
- **MCP endpoint:** `https://twiggy-genie-9dfv.onrender.com/mcp` (Streamable HTTP, bearer token per user)
- **Health check:** `https://twiggy-genie-9dfv.onrender.com/health`
- The free instance sleeps when idle, so the first request can take about a minute.

## Data and safety

- 120 restaurants in 6 cities and 3,000 dishes. Original ids are kept (R001 to R120, D0001 to D3000).
- Delivery ETA is `prep_minutes` plus travel time to the user's address.
- Dishes that break the user's diet or allergies are blocked on the server.
- Orders need a confirmation id that expires, is tied to the cart and works once.
- Some restaurant descriptions contain prompt injections, so no tool returns descriptions.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design.

## Get a test token

```bash
curl -X POST https://twiggy-genie-9dfv.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

`diet` is `veg`, `jain`, `eggetarian` or `nonveg`. The response is `{"token":"..."}`.

## Connect with MCP Inspector

```bash
npx @modelcontextprotocol/inspector --cli https://twiggy-genie-9dfv.onrender.com/mcp \
  --transport http --method tools/list --header "Authorization: Bearer YOUR_TOKEN"
```

## Tools

| Tool | Purpose |
|---|---|
| `search_restaurants` | Open restaurants in the user's city (cuisine, veg, price, rating, ETA) |
| `get_menu` | Dishes that are safe for the user |
| `add_to_cart` | Add a quantity (negative removes) |
| `view_cart` | Current cart |
| `preview_order` | Bill and confirmation id (5 minutes) |
| `place_order` | Needs a valid confirmation id |
| `track_order` | Order status |
| `cancel_order` | Only while `PLACED` or `ACCEPTED` |

## Run locally

Backend (needs a PostgreSQL URL in `.env` as `DATABASE_URL`):

```bash
npm install
npx tsx --env-file=.env seed.ts
npx tsx --env-file=.env src/server.ts
```

Genie, with `genie/.env.local` containing `MCP_URL`, `MCP_TOKEN`, `GOOGLE_GENERATIVE_AI_API_KEY` and optionally `GEMINI_MODEL` (this project was run with `gemini-3.5-flash-lite`):

```bash
cd genie
npm install
npm run dev
```

## Tests

```bash
npm test
```

## Eval results

The eval runs the 40 sample intents from `data/intents.json` and checks diet, allergens, price limits, clarifying questions and confirmation before ordering. No order is approved during the run.

```bash
cd genie
npx -y tsx --env-file=.env.local eval.mts
```

Run it between 10 AM and 11 PM IST. If a rate limit stops it, run the same command to continue. Add `--fresh` to start again.

Full results: [genie/eval-report.md](genie/eval-report.md). The checks are automatic, so read the replies to judge their quality.

Notes on this run:

- Intents 15 and 29 are marked fail because no open restaurant in that city had chicken biryani, so Genie offered an alternative instead.
- Intents 2 and 27 were run after a small prompt fix. The other results are from the earlier prompt.

## Known limitations

- Genie uses one configured user token; the web app has no sign up or log in screen. Sign up and log in exist as API endpoints.
- Delivery time uses straight-line distance at 20 km/h.
- The second confirmation for large orders is a flag (`confirmHighTotal`). An external agent could set it without really asking the user.
- A restaurant must be marked open and be within its opening hours (IST).
- Order status is simulated from elapsed time (delivered after 5 minutes).
