# Architecture

```
Browser ── Genie (Next.js) ── Gemini
                 │ MCP (Streamable HTTP, bearer token)
Claude/Cursor ───┤
                 ▼
          Express: /mcp and /api  ──►  commerce.ts  ──►  PostgreSQL (Neon)
```

| File | Role |
|---|---|
| `src/server.ts` | Startup, sign up, log in, eval token, profile |
| `src/auth.ts` | Tokens (stored as SHA-256 hashes) and the auth middleware |
| `src/commerce.ts` | All business and safety rules |
| `src/routes.ts` | REST API |
| `src/mcp.ts` | The 8 MCP tools with input and output schemas |
| `seed.ts` | Loads the dataset |
| `genie/` | Chat UI, tool trace, cart panel |

## Decisions

**Rules live in `commerce.ts`, not in prompts.** REST and MCP call the same functions, so any agent gets the same checks.

**The user comes from the token.** No tool accepts a user id. A new MCP server is built for each request, bound to one user.

**Confirmation id is enforced in code.** It is stored with the user, a hash of the cart and an expiry. A single `UPDATE` checks all of them and marks it used. A model cannot invent one, and changing the cart invalidates it.

**Diet and allergen checks run twice**, when adding to the cart and again at preview and order time.

**Prompt injection.** Restaurant descriptions are never returned by any tool, so injected text in them does not reach the model.

**Asking before ordering.** Genie marks `place_order` as needing user approval, so the order runs only after the user clicks Yes. External MCP clients rely on their own approval prompt plus the confirmation id.
