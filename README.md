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


## New in Round 3

### 1. A link the client can answer from
In the Questions tab, **Send to client** makes a link to `/answer`, a simple page with only the ticked questions, each with the client's own words beside it. The client answers, can tick **Not sure yet** so a point stays open instead of being guessed, and presses Send. Their answers come back as a link (by email or copied) that opens the freelancer's brief and shows each answer for checking before it is applied. The questions and the answers travel inside the links themselves (compressed JSON in the URL fragment, which browsers never send to the server), so there are no accounts, no database and nothing stored on a server.

### 2. Paste a whole reply and it updates the brief
In the Review tab, **Paste client reply** takes a whole message or email thread. BriefReady splits it into clauses, matches each to the point it answers, and shows every match for review: the point (changeable), the client's words (editable) and what kind of update it is (fills a missing point, settles an unclear one, or changes what the client said before). Changes of mind are flagged instead of overwritten: a different budget amount, date or page count is called out with the earlier value beside it, and something the client now rules out is marked. Clauses it could not place are listed so nothing is lost. With a Groq key the matching is done by the model, and any quote not found word for word in the reply is dropped. Every point keeps a dated history of what the client said, where it came from and what it replaced.

### 3. Lock the scope and catch new requests that go beyond it
The Scope tab locks the agreed brief with a date and shows it as a clean scope document (included, not included, still to be confirmed, deliverables) that can be downloaded as Markdown or printed. Paste any later message from the client and BriefReady sorts it into: outside the agreed scope, ruled out when the scope was agreed, possibly new work, changes to the agreed deadline, budget or revisions, and already agreed, each quoting the client's words and the agreed term. It then drafts a polite change-request message, editable, to copy or email.

