# Engineering Portal

Engineering documentation that stays true, because it is built from live API calls instead of copy and paste.

Every page is **data plus a recipe**. Each block on a page names an API request, an optional
[JSONata](https://jsonata.org) transform, and a view (status grid, table, timeline, chart, number,
list, details, code, text, terminal commands, a "Try it" API call). Anyone can write a page in the
**editor**: type like a document, press + to add steps, images, callouts or live data, and drag
blocks to reorder them. Developers get the **API tools** (the Studio) for requests, transforms and
raw bindings, and the same REST API the screens use. Nothing about a page, product or API lives in
code, so adding or changing a page never needs a deploy.

| Home | New page |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![New page](docs/screenshots/new-page.png) |
| **Editor** | **Reader** |
| ![Editor](docs/screenshots/editor.png) | ![Reader](docs/screenshots/reader.png) |
| **API tools** | **Hub** |
| ![Studio](docs/screenshots/studio.png) | ![Hub](docs/screenshots/hub.png) |

## What is in it

| Area | What it does |
| --- | --- |
| **Home and products** | The home page, Engineering Portal, is organized by product: search, every product with the team that owns it, and what changed lately. A team adds its product in one step and starts its first page right there. |
| **Search** | `⌘K` (`Ctrl K` on Windows and Linux), `/`, or the search button on a phone. Words match in any order, one typo is forgiven, titles rank above text, and a match inside a page shows the words around it. |
| **Reader** | Fast pages whose views load live data and refresh on their own while the page is open. Reader inputs live in the URL (`?team=payments`), text can carry live values (`{{data.path}}`), and every page asks "Was this helpful?". |
| **New page** | One sheet, three ways to start, then every published page as a template. **Blank page**, **Describe it** (Devin builds the page from your APIs), or **Use your own AI agent**. Or copy any page that already works, filtered by what it shows (steps, screenshots, live table, status grid, chart, reader inputs...). Every way opens in the editor, and nothing is published until you say so. |
| **Editor** | A writing surface for people who don't code. Click and type, select text for the format bar, press + (or drop an image) to add a block, drag the grip to reorder. A live view is three plain choices in a side panel: where the data comes from, what to show, how to show it; the fields are chosen for you. Autosaves. A new page takes its address from its title and its owner from the product. |
| **Describe it (Devin)** | Say what the page should show. The composer finds the matching API, takes a real sample, and Devin builds either a page of portal blocks anyone can edit, or one custom HTML page. You see the draft live before the page is created. Without a Devin key a local drafter does the same from the response shape, so the demo works offline. |
| **Your own AI agent** | Step 1 hands your agent a skill, `GET /v1/agent/skill`: the portal's look, its helper classes, and the live list of APIs it may read. Step 2: drop in the HTML file it returns. Agent pages run in a sandboxed frame with the portal's design tokens and read live data with `portal.get(connection, path)`. |
| **Primers** | Two blocks for teaching. **Terminal commands**: steps a reader copies and runs in their own terminal, per operating system, filled in with their inputs, with the output to expect and progress that is kept. **Try it**: one API call the reader sends with a button; values from the response carry into the next step. |
| **Download HTML** | Any page, from the reader or the editor menu, as one self-contained HTML file with its live data as of now. |
| **Images** | Paste, drop or pick an image; it is stored in Mongo (`/v1/assets`) and referenced from the page. |
| **API tools (Studio)** | Three panes: Request, Data, View. Pick an operation from the API's OpenAPI document, see the response as a tree, click fields to bind them, preview instantly (`⌘↵` runs the request), autosave drafts, publish versions. |
| **Freshness guardian** | On publish, each live block's response shape is fingerprinted. A scheduled check re-runs every request and flags a view when a field it shows is gone. A change the view does not use is recorded and asks nothing of anyone. Readers see a note on a flagged view; the Hub lists what needs attention, in plain words. Each page gets a 0 to 100 score from view health, review date and reader feedback. Publishing sets a review date six months out unless you choose one. |
| **Hub** | Health across all pages, products and their pages, and API connections. |

Each product is ordinary content (stored as a space with an owning team). The demo seeds the
platform's own products (infrastructure requests, guardrails, workflows, platform operations and
more) and two full-size primers: a kubectl walkthrough and an API walkthrough.

## Run the demo

Needs Java 21 and Node 20+. No database is required: the `demo` profile starts an in-memory
MongoDB-compatible store and seeds sample products, pages, and a mock platform API.

```bash
# terminal 1
cd backend
./gradlew bootRun --args='--spring.profiles.active=demo'

# terminal 2
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

To watch the freshness guardian work, make the mock API rename a field, then press **Check now**
in **Hub → Health**. Four pages are flagged, and each broken view tells its readers:

```bash
curl -X POST localhost:8080/mock/_drift -H 'content-type: application/json' -d '{"enabled":true}'
# and back again
curl -X POST localhost:8080/mock/_drift -H 'content-type: application/json' -d '{"enabled":false}'
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://localhost:27017/engineer_portal` | MongoDB connection (`docker compose up -d` starts one). |
| `MONGODB_DATABASE` | `engineer_portal` | Database name. |
| `PORTAL_PUBLIC_URL` | `http://localhost:8080` | Used as `{{self}}` in connection base URLs. |
| `PORTAL_SEED_DEMO` | `true` | Seeds demo content into an empty database. Set `false` in real environments. |
| `PORTAL_FRESHNESS_INTERVAL` | `PT10M` | How often the guardian re-checks every live view. |
| `DEVIN_API_KEY` | empty | Enables Devin. Empty means the local drafter is used. |
| `DEVIN_ORG_ID` | empty | Set it to use Devin's current API (v3, service-user keys that start with `cog_`). Empty uses the legacy v1 API. |
| `DEVIN_API_URL` | `https://api.devin.ai` | Devin API base URL. |
| `DEVIN_MAX_ACU` | empty | Optional spending cap for one Devin session. |

### Who can run what

- **Connections never store secrets.** A connection names an environment variable (for example
  `PLATFORM_API_TOKEN`) and the header to send it in; the backend reads the value at call time.
  The name must look like `UPPER_SNAKE_CASE`, and the portal's own settings (`DEVIN_API_KEY`,
  `MONGODB_URI`, anything starting `PORTAL_`, `SPRING_`...) are refused.
- **Readers can only run what an author published.** A published view is run by its id
  (`POST /v1/pages/{pageId}/blocks/{blockId}/run`): the server looks up the saved request and fills
  in the page's declared inputs. A custom HTML page may only read
  (`POST /v1/pages/{pageId}/data`, always a GET upstream).
- **`POST /v1/invoke` is the authoring tool**, used by the editor and the Studio while a request
  is still being written. When sign-in is added, this is the endpoint to restrict to authors.

Authentication is intentionally not included yet.

## Architecture

```
frontend/  React 19, Vite, Tailwind v4 (Atlas design tokens), JSONata, TipTap, dnd-kit
  pages/      Home, Space (a product), Reader, Hub
  editor/     the page editor: rich text, the + menu, the live view panel, the New page sheet, uploads, the AI agent kit
  studio/     Studio, Request / Data / View panes, page settings
  views/      the view catalog and its renderers (one renderer per view type)

backend/   Spring Boot 4 WebFlux, reactive MongoDB, Gradle (Kotlin DSL), Java 21
  content/      products, pages (draft + published), versions, feedback, search    /v1/spaces, /v1/pages, /v1/templates, /v1/search
  assets/       uploaded images stored in Mongo                                    /v1/assets
  agent/        the skill for people's own AI agents (rules + live API list)       /v1/agent/skill
  connections/  API connections and their OpenAPI operations                       /v1/connections
  invoke/       the proxy: variables, secrets, cache; readers run saved blocks     /v1/invoke, /v1/pages/{id}/blocks/{id}/run
  freshness/    shape fingerprints, scheduled checks, scores                       /v1/freshness
  composer/     Devin port + adapter (v1 and v3), local drafter, view contract     /v1/compose
  demo/         mock platform API and seed content (demo only)                     /mock
```

Everything the screens do goes through that REST API, so a script can do it too: create a page
(`POST /v1/pages`), write it (`PUT /v1/pages/{id}/draft`), publish it
(`POST /v1/pages/{id}/publish`), read it (`GET /v1/spaces/{product}/pages/{page}`).

Adding a new kind of view is the only change that needs code: add it to
`frontend/src/views/catalog.ts`, write its renderer, and add the type to
`backend/.../composer/ViewCatalog.java` so the composer can use it.

## Tests

```bash
cd backend && ./gradlew test
cd frontend && npm test
```

`e2e/claims.js` checks every claim on this page against the running demo in a real browser: it
adds a product, makes pages every way there is, edits, publishes, breaks an API and watches the
guardian catch it. Start the demo fresh, then (with [Playwright](https://playwright.dev) installed):

```bash
node e2e/claims.js                      # 32 claims, about five minutes, screenshots in e2e/out
python3 e2e/demo.py e2e/out demo.html   # the same run as one scrollable page (needs Pillow)
```

## Not built yet

- **Sign-in and permissions.** There are no accounts. Anyone who can open the portal can edit it.
- **A checked Devin run.** The Devin connection is unit tested; the demo runs on the local drafter.
- **From the plan:** Action blocks and living maps (deferred), glossary hover cards, a message to
  the owner when a page goes stale, drag-to-bind and autocomplete in the API tools, graph and schema
  views, answers inside search.
