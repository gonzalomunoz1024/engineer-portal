# Engineering Portal

Engineering documentation that stays true, because it is built from live API calls instead of copy and paste.

Every page is **data plus a recipe**. Each block on a page names an API request, an optional
[JSONata](https://jsonata.org) transform, and a view (status grid, table, timeline, chart, number,
list, details, code, text). Anyone can write a page in the **editor**: type like a document, press +
to add steps, images, callouts or live data, and drag blocks to reorder them. Developers get the
**API tools** (the Studio) for requests, transforms and raw bindings. Nothing about a page, space or
API lives in code, so adding or changing a page never needs a deploy.

| Editor | New page from a template |
| --- | --- |
| ![Editor](docs/screenshots/editor.png) | ![Templates](docs/screenshots/templates.png) |
| **Reader** | **API tools** |
| ![Reader](docs/screenshots/reader.png) | ![Studio](docs/screenshots/studio.png) |
| **Home** | **Hub** |
| ![Home](docs/screenshots/home.png) | ![Hub](docs/screenshots/hub.png) |

## What is in it

| Area | What it does |
| --- | --- |
| **Reader** | Fast pages whose views load live data, with variables in the URL (`?env=prod`), prose with `{{data.path}}` tokens, and a "Was this helpful?" signal. |
| **Editor** | A writing surface for people who don't code. Click and type, select text for the format bar, press + (or drop an image) to add a block, drag the grip to reorder. Live blocks are set up in a side panel: pick a data source, pick what to show, pick how to show it. Autosaves; Publish when ready. |
| **Templates** | Every published page is a template. "New page" opens a gallery filtered by capability (steps, screenshots, live table, status grid, chart, reader inputs...); picking one copies its blocks into a new draft. |
| **Home and products** | The home page, Engineering Portal, is organized by product: search all docs, every product (with the team that owns it), and what changed lately. A team adds its product in one step ("Add your product") and starts its first page from a template, with Devin, or with its own AI agent. |
| **Build with an AI agent** | "New page → Build with an AI agent" (or + → HTML on any page), two ways. **Devin builds it**: describe the page; the composer runs Devin with the agent skill, your APIs and a real sample (`POST /v1/compose` with `format: html`); without a Devin key a local drafter picks the matching API and writes the page. **Your own AI agent**: step 1 hands your agent a skill, `GET /v1/agent/skill`: the portal's look, helper classes, and the live list of APIs it can read. Step 2: drop the HTML file it returns. HTML runs in a sandboxed frame with the portal's design tokens, and reads live data through `portal.get(connection, path)`, which goes through the invoke proxy (GET only, secrets stay on the server). |
| **Download HTML** | Any page, from the reader or the editor menu, as one self-contained HTML file with its live data as of now. |
| **Images** | Paste, drop or pick an image; it is stored in Mongo (`/v1/assets`) and referenced from the page's markdown. |
| **API tools (Studio)** | Three panes: Request, Data, View. Pick an operation from the API's OpenAPI spec, see the response as a tree, click fields to bind them, preview instantly, autosave drafts, publish versions. |
| **Freshness guardian** | On publish, each live block's response shape is fingerprinted. A scheduled check re-runs every query and flags views whose bound fields disappeared (BROKEN) or whose shape drifted (CHANGED). Each page gets a 0 to 100 freshness score from block health, review date and reader feedback. |
| **AI page composer** | Describe a page in a sentence. The composer calls the API for a real sample and asks Devin to draft blocks against the view contract; the draft opens in the Studio for review. Without a Devin key, a local drafter does the same from the response shape. |
| **Hub** | Freshness across all pages, products, and API connections. |

Each product is ordinary content (stored as a space with an owning team). The demo seeds the
platform's own products (infrastructure requests, guardrails, workflows, platform operations and
more); teams add, rename or remove theirs from the home page or the Hub.

## Run the demo

Needs Java 21 and Node 20+. No database is required: the `demo` profile starts an in-memory
MongoDB-compatible store and seeds sample spaces, pages, and a mock platform API.

```bash
# terminal 1
cd backend
./gradlew bootRun --args='--spring.profiles.active=demo'

# terminal 2
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. Press `⌘K` to search or jump anywhere.

To watch the freshness guardian work, make the mock API drift, then press **Check now** in **Hub → Health**:

```bash
curl -X POST localhost:8080/mock/_drift -H 'content-type: application/json' -d '{"enabled":true}'
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://localhost:27017/engineer_portal` | MongoDB connection (`docker compose up -d` starts one). |
| `MONGODB_DATABASE` | `engineer_portal` | Database name. |
| `PORTAL_PUBLIC_URL` | `http://localhost:8080` | Used as `{{self}}` in connection base URLs. |
| `PORTAL_SEED_DEMO` | `true` | Seeds demo content into an empty database. Set `false` in real environments. |
| `DEVIN_API_KEY` | empty | Enables the Devin-backed composer. Empty means the local drafter is used. |
| `DEVIN_API_URL` | `https://api.devin.ai` | Devin API base URL. |

API connections never store secrets. A connection names an environment variable (for example
`PLATFORM_API_TOKEN`) and the header to send it in; the backend reads the value at call time.

## Architecture

```
frontend/  React 19, Vite, Tailwind v4 (Atlas design tokens), JSONata, react-router
  pages/      Home, Space, Reader, Hub
  editor/     the page editor: rich text (TipTap), inserter, live block panel, templates, uploads, AI agent kit
  studio/     Studio, Request / Data / Bind panes, page settings
  views/      the view catalog and its renderers (one renderer per view type)

backend/   Spring Boot 4 WebFlux, reactive MongoDB, Gradle (Kotlin DSL), Java 21
  content/      spaces, pages (draft + published), versions, feedback, search      /v1/spaces, /v1/pages, /v1/templates
  assets/       uploaded images stored in Mongo                                    /v1/assets
  agent/        the skill for people's own AI agents (rules + live API list)       /v1/agent/skill
  connections/  API connections and their OpenAPI operations                       /v1/connections
  invoke/       proxy that runs a block's request with variables, secrets, cache   /v1/invoke
  freshness/    shape fingerprints, scheduled checks, scores                       /v1/freshness
  composer/     Devin port + adapter, local drafter, view contract                 /v1/compose
  demo/         mock platform API and seed content (demo only)                     /mock
```

Adding a new kind of view is the only change that needs code: add it to
`frontend/src/views/catalog.ts`, write its renderer, and add the type to
`backend/.../composer/ViewCatalog.java` so the composer can use it.

Authentication is intentionally not included yet.

## Tests

```bash
cd backend && ./gradlew test
cd frontend && npm test
```
