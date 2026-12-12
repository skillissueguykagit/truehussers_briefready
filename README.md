# BriefReady

Paste a client's project request and get a draft brief that keeps what they said apart from what still needs their answer.

Live: https://truehussersbriefready.vercel.app/

- Labels 13 points (project type, pages, features, content, deadline, budget, definition of done and more) as **Confirmed**, **Unclear** or **Missing**, quoting the client's own words.
- Flags vague wording such as "modern", "simple" or "ASAP", hedges like "maybe" or "around", and anything the client rules out.
- Builds an editable brief (unsettled fields read *To be confirmed*), a deliverables checklist and a prioritised list of questions to send.

## Two ways to use it

### Claude connector (MCP)

A stateless MCP server over Streamable HTTP at `/api/mcp`, with three read-only tools: `review_request`, `draft_brief` and `client_questions`.

```bash
claude mcp add --transport http briefready https://truehussersbriefreadyapp.vercel.app/api/mcp
```

In the Claude app: Settings, Connectors, Add custom connector, and paste `https://truehussersbriefreadyapp.vercel.app/api/mcp`.

### Web app

Open `/app`. Briefs are saved in the browser, so you can come back to them from the start screen. Open any point to see the client's words, then paste the client's reply to confirm it: the brief, checklist and questions update, and your own edits are kept. Copy or download the brief as Markdown, tick the questions to send and copy or email them.

It works with no key, using the built-in rules. Add a Groq (`gsk_…`) API key, free at console.groq.com, or a Grok (xAI, `xai-…`) key at the top for an AI reading. The key stays in the browser's localStorage and is sent with each review to `/api/ai`, which forwards it to the provider and stores nothing. Any quote the AI returns that is not found word for word in the request is dropped.

## Files

| File | What it holds |
|---|---|
| `index.html` | Landing page |
| `app.html`, `app.js`, `styles.css` | Web app |
| `engine.js` | Rules that analyse a request and build the brief, checklist and questions (shared by the app, the landing demo and the MCP server) |
| `api/mcp.js` | MCP server |
| `api/ai.js` | Proxy to Grok or Groq with the user's own key |
| `vercel.json` | Clean URLs and function settings |
| `img/` | Photographs by Lewis Hine (1920–1931), The Metropolitan Museum of Art, public domain |

## Run locally

```bash
vercel dev
```

Black and white only. Type: Geist for display, Inter for the interface.

## How this repository is put together

The code was uploaded in 6 parts by 6 people. Each part's notes are in `parts/`.

| Part | What | Files |
|---|---|---|
| 1 | Project setup and docs | `README.md`, `.gitignore`, `vercel.json`, `favicon.svg` |
| 2 | Rule engine | `engine.js` |
| 3 | Claude connector and AI proxy | `api/mcp.js`, `api/ai.js` |
| 4 | Landing page and photographs | `index.html`, `img/icarus.jpg`, `img/empire.jpg`, `img/mechanic.jpg` |
| 5 | Web app screens and styles | `app.html`, `styles.css` |
| 6 | Web app logic | `app.js` |
