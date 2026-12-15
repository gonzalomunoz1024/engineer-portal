# LightSpeed documentation

A simple, branded website that explains LightSpeed to someone who has never seen it and gets them to
the right outcome: a **home page**, a **tutorial** split into pages, and **API documentation**.

It was reshaped after team feedback (2026-12-15): a website, not a wiki; top bar and left navigation;
brand red and typography; WCAG AA; and a shell that other sites can reuse.

## What is in it

| Part | Address | What it is |
| --- | --- | --- |
| Home | `/` | What LightSpeed is and does, from the Executive Product Brief, with calls to action into the tutorial and the API documentation. |
| Tutorial | `/tutorial` | "From an API to a self-service workflow": an overview, the key concepts, four step pages (resource type, credentials, create workflow, use the resource), then Run, Sandbox and promote, Reference and FAQ. Every step page shows the four steps, what is done, "On this page", and Previous and Next. |
| API documentation | `/api-docs` | How routes are generated for every resource type, authentication, and a reference drawn from an OpenAPI file. |

| Provider discovery | `/provider-discovery` | The step before LightSpeed: a provider gives an OpenAPI JSON file and the page finds their nouns and actions (verbs), or they write them by hand. They say who each action is for (developers, operations, platform, database administrators) and get one `kind: ResourceType` file per noun plus a discovery file that lists every action and the route LightSpeed will generate for it. |

Provider discovery is **not written in this app's code**. It is a page made with the page builder: one
HTML file (`backend/src/main/resources/seed/pages/provider-discovery.html`) published as a page of the
product "LightSpeed", and the site shows it through `<BuilderPage>`. Edit it in the editor
(`/edit/<id>`, linked under the page) or publish a new file with
`python3 e2e/push-page.py <file.html> lightspeed provider-discovery`; nothing is deployed. It needs the
backend running (`cd backend && ./gradlew bootRun --args='--spring.profiles.active=demo'`); the rest of
the site does not. What the page builder cannot do yet, so the page does not either: it cannot send the
result to LightSpeed (a page can only read from APIs), it reads JSON and not YAML, and it hands the
files over as text to copy or as one download.

## Where things are

| You want to | Go to |
| --- | --- |
| Reuse the shell for another site | `frontend/src/site/shell/` (`SiteShell.tsx`, `shell.css`, `icons.tsx`). It takes a brand, a navigation tree and a search list, and knows nothing about LightSpeed. |
| Change the wordmark or product name | `frontend/src/site/brand.ts` |
| Change brand colours or typefaces | the custom properties at the top of `frontend/src/site/shell/shell.css` |
| Add or reorder a page | one entry in `frontend/src/site/pages.tsx` and one file in `frontend/src/site/pages/`. Navigation, breadcrumbs, Previous and Next, and search follow. |
| Add a tutorial screenshot | drop the PNG in `frontend/public/lightspeed/screens/` under the name the step's `<Shot file="...">` asks for. Until then the step shows a labelled frame. |
| Replace the API reference | replace `frontend/public/lightspeed/openapi.json` with the real OpenAPI document. |

Text that was written without its source is marked on the page with a dashed "Draft: confirm before
launch" note (`<NeedsReview>`). Search the pages for `NeedsReview` to list them.

## Run it

```
cd frontend && npm install && npm run dev      # http://localhost:3000
```

Home, tutorial and API documentation are static and need no backend. Check the site in a real browser with
`node e2e/site.js <outdir>` (add `AXE=<path to axe.min.js>` to run the WCAG A and AA rules on every page, and
`BUILDER=1` with the backend running to check Provider discovery too).

## Accessibility

Built to WCAG 2.2 AA: a skip link, landmarks, one `h1` per page, visible focus, full keyboard use
(navigation, search, copy buttons), text contrast of at least 4.5:1 (white on brand red `#D71E28` is 5.0:1),
no information by colour alone, reflow at 320px and at 200% zoom, and reduced motion respected.
An automated check cannot prove conformance; a manual screen reader pass is still to be done.

## The earlier page builder

The page builder that came before (drag and drop editor, API tools, Hub and the rest) is still in this
repository and now lives at `/workspace`. Nothing on the site links to it, and its code only loads when
one of its addresses is opened. It needs the backend (`backend/`, Java, Spring, Gradle, MongoDB). The
rest of this file describes it.

## Engineering Portal (the page builder, at `/workspace`)

Engineering documentation that stays true, because it is built from live API calls instead of copy and paste.

Every page is **data plus a recipe**. Each block on a page names an API request, an optional
[JSONata](https://jsonata.org) transform, and a view (status grid, table, timeline, chart, number,
list, details, code, text, a diagram, terminal commands, a "Try it" API call, a whole API reference).
Anyone can write a page in the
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
| **Bring a document** | **A typed table, about to go live** |
| ![Bring a document](docs/screenshots/import.png) | ![Make it live](docs/screenshots/make-it-live.png) |
| **Version history** | **An onboarding path** |
| ![Version history](docs/screenshots/history.png) | ![A path](docs/screenshots/path.png) |
| **API reference from an OpenAPI document** | **An HTML page an agent wrote** |
| ![API reference](docs/screenshots/api-reference.png) | ![An agent's page](docs/screenshots/agent-page.png) |

## What is in it

| Area | What it does |
| --- | --- |
| **Home and products** | The home page, Engineering Portal, is organized by product: search, every product with the team that owns it, and what changed lately. A team adds its product in one step and starts its first page right there. |
| **Search** | `⌘K` (`Ctrl K` on Windows and Linux), `/`, or the search button on a phone. Words match in any order, one typo is forgiven, titles rank above text, and a match inside a page shows the words around it. Before you type, it lists your favourites and the pages you opened last. A glossary word typed whole is answered with its meaning; tags and paths are found too. |
| **Reader** | Fast pages whose views load live data and refresh on their own while the page is open. Reader inputs live in the URL (`?team=payments`), text can carry live values (`{{data.path}}`), and every page asks "Was this helpful?". |
| **New page** | One sheet, four ways to start, then every published page as a template. **Blank page**, **Describe it** (Devin builds the page from your APIs), **Use your own AI agent**, or **Bring a document**. Or copy any page that already works, filtered by what it shows (steps, screenshots, live table, status grid, chart, reader inputs...). Every way opens in the editor, and nothing is published until you say so. |
| **Bring a document** | Pages you already have become drafts. Drop Markdown or HTML files (several at once, or a whole folder), or paste a Confluence link. Text stays text, a table becomes a table block, a note or warning panel becomes a callout, code keeps its language. Pictures dropped with the files, or attached to the wiki page, are copied into the portal, and links between documents brought in together point at the new pages. You see what each document holds before anything is created. |
| **Tables** | Two kinds, one look. A **Table** is typed where it stands: Tab goes across, Enter goes down, cells copied from a spreadsheet paste as cells, and a cell can hold a link. A **Live table** reads its rows from an API. When the rows of a typed table are already in a connected API, a line under it offers **Make it live**: one click (with Undo) and the table shows what the API says from then on. **Keep as typed** dismisses the offer. |
| **Editor** | A writing surface for people who don't code. Click and type, select text for the format bar, press + (or drop an image) to add a block, drag the grip to reorder. A live view is three plain choices in a side panel: where the data comes from, what to show, how to show it; the fields are chosen for you. Autosaves. A new page takes its address from its title and its owner from the product. |
| **Describe it (Devin)** | Say what the page should show. The composer finds the matching API, takes a real sample, and Devin builds either a page of portal blocks anyone can edit, or one custom HTML page. Devin is told about every kind of block (diagrams, typed tables, an API reference, the shared blocks that exist), the glossary's words and the tags in use, and gives the page its tags. You see the draft live before the page is created. Without a Devin key a local drafter does the same from the response shape, so the demo works offline. |
| **Your own AI agent** | Step 1 hands your agent a skill, `GET /v1/agent/skill`: the portal's look, its helper classes, and live lists of what this portal holds (the APIs it may read, the shared blocks, the glossary, the tags in use, the pages it can link to). Step 2: drop in the HTML file it returns. Agent pages run in a sandboxed frame with the portal's design tokens and read live data with `portal.get(connection, path)`. Plain HTML gets the portal's features for free: `<pre><code class="language-rego">` is coloured, `<pre class="mermaid">` is drawn, glossary words explain themselves, `<div data-portal-shared="id">` shows a shared block, a link to `/s/product/page` opens in the portal, and `<meta name="keywords">` becomes the page's tags. `portal.reference(connection)` hands the page an API's whole reference. |
| **Primers** | Two blocks for teaching. **Terminal commands**: steps a reader copies and runs in their own terminal, per operating system, filled in with their inputs, with the output to expect and progress that is kept. **Try it**: one API call the reader sends with a button; values from the response carry into the next step. |
| **Download HTML** | Any page, from the reader or the editor menu, as one self-contained HTML file with its live data as of now. |
| **Images** | Paste, drop or pick an image; it is stored in Mongo (`/v1/assets`) and referenced from the page. |
| **API tools (Studio)** | Three panes: Request, Data, View. Pick an operation from the API's OpenAPI document, see the response as a tree, click fields to bind them, preview instantly (`⌘↵` runs the request), autosave drafts, publish versions. |
| **Freshness guardian** | On publish, each live block's response shape is fingerprinted. A scheduled check re-runs every request and flags a view when a field it shows is gone. A change the view does not use is recorded and asks nothing of anyone. Readers see a note on a flagged view; the Hub lists what needs attention, in plain words. Each page gets a 0 to 100 score from view health, review date and reader feedback. Publishing sets a review date six months out unless you choose one. |
| **Hub** | Health across all pages, products and their pages, and API connections. |
| **Version history** | Every publish is a version. Open one from the page settings to see what it changed, word by word, what restoring it would change in your draft, and the page as it was. **Restore this version** puts it in the draft (with Undo); readers see it once you publish. |
| **Links that survive** | Rename a page, or a product, and the old address keeps opening it. The page settings list the addresses that still lead there. |
| **Move a page** | Choose another product in the page settings. The page moves at once and every earlier address lands on it. |
| **Preview link** | **Copy a preview link** in the editor's menu gives a link that shows the draft, to anyone who holds it, before it is published. Turn it off in the page settings and the link stops working. |
| **Diagrams and coloured code** | A **Diagram** block is drawn from a few lines of [Mermaid](https://mermaid.js.org) text (flow, sequence, states, timeline), in the portal's colours, light and dark; the editor draws as you type and says which line it cannot read. A ```` ```mermaid ```` fence inside text is drawn too. Code is coloured by its language (21 of them, Rego included). |
| **Glossary** | The organisation's words and what they mean, at `/glossary`. Every page underlines each word the first time it uses it; pointing at it, tabbing to it or tapping it shows the meaning without leaving the page. Anyone can add a word. |
| **Onboarding paths** | Pages to read in order, at `/paths`. A new joiner presses **Start**, reads a step, presses **Done, continue**, and can leave and come back: the path remembers where they were. Anyone builds a path by picking pages and dragging them into order. |
| **Tags** | Words a page carries, added in its settings. A tag gathers pages from every product at `/tags/<tag>`; the home page offers the tags in use. |
| **Shared blocks** | Write a warning, a contact table or a diagram once and show it on many pages. **Share across pages** in a block's menu makes one; **+ → Shared block** adds it elsewhere. **Edit on every page** changes it in one place, and every page that shows it follows without being published again. A block still on a page cannot be deleted. |
| **API reference** | **Make a reference page** on a connection (Hub → Connections) creates a page that lists every operation in the API's OpenAPI document: parameters, body and response fields, an example of each, and **Try it** for reads. It is read from the document each time, so it cannot fall behind the API. Also a block: **+ → API reference**. |
| **Favourites and recently viewed** | Star a page and it waits on your home page, next to the pages you opened last. |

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

- **A wiki is read through a connection, like any other API.** A pasted link is only fetched
  when a connection exists for that site, with that connection's token. Pictures are only fetched
  from the same site, and a redirect to a file store is followed without the token.

- **A preview link is a secret address, not a login.** It is 24 random characters, shows one
  draft, read-only, and stops working when it is turned off or the page is deleted.
- **A custom HTML page stays in its sandbox.** Coloured code, diagrams, glossary words and shared
  blocks are made by the portal and handed to the frame as text; the frame still cannot reach the
  portal's cookies, storage or DOM.

Authentication is intentionally not included yet. Until it is, what belongs to one reader
(favourites, recently viewed, progress along a path) is kept in that reader's browser.

### Connect Confluence

Add a connection in **Hub → Connections** whose Base URL is the wiki itself, then paste page links
under **New page → Bring a document**.

| | Base URL | Scheme | The secret variable holds |
| --- | --- | --- | --- |
| Confluence Cloud | `https://your-company.atlassian.net/wiki` | `Basic` | `email:api-token`, base64 encoded |
| Confluence Data Center | `https://wiki.your-company.com` | `Bearer` | a personal access token |

The demo ships a stand-in wiki at `/mock/wiki` so the import can be tried without one; the import
screen offers its sample page.

## Architecture

```
frontend/  React 19, Vite, Tailwind v4 (Atlas design tokens), JSONata, TipTap, dnd-kit
  pages/      Home, Space (a product), Reader, Hub, Glossary, Paths, a tag's pages
  editor/     the page editor: rich text, the + menu, typed tables, diagrams, shared blocks, version history, the live view panel, the New page sheet, document import, uploads, the AI agent kit
  lib/        importDoc (Markdown and HTML to blocks), typedTable, pageDiff (what a version changed), terms (glossary words in text), highlight, the reader's shelf and path progress
  studio/     Studio, Request / Data / View panes, page settings (tags, move, preview link, history)
  views/      the view catalog and its renderers (one renderer per view type), the diagram drawer, the API reference, the frame custom HTML runs in (HtmlFrame + frameRuntime.js)

backend/   Spring Boot 4 WebFlux, reactive MongoDB, Gradle (Kotlin DSL), Java 21
  content/      products, pages (draft + published), versions, old addresses,      /v1/spaces, /v1/pages, /v1/templates, /v1/search,
                preview links, tags, shared blocks, feedback, search               /v1/preview, /v1/tags, /v1/shared
  glossary/     the organisation's words                                           /v1/glossary
  paths/        onboarding paths: pages in order                                   /v1/paths
  assets/       uploaded images stored in Mongo                                    /v1/assets
  agent/        the skill for AI agents (rules + what this portal holds, live)     /v1/agent/skill
  connections/  API connections, their OpenAPI operations and the API reference    /v1/connections, /v1/connections/{id}/reference
  invoke/       the proxy: variables, secrets, cache; readers run saved blocks     /v1/invoke, /v1/pages/{id}/blocks/{id}/run
  freshness/    shape fingerprints, scheduled checks, scores                       /v1/freshness
  composer/     Devin port + adapter (v1 and v3), local drafter, view contract     /v1/compose
  imports/      a wiki page from its link, and the API that holds a typed table    /v1/import
  demo/         mock platform API, a stand-in wiki, and seed content (demo only)   /mock
```

Everything the screens do goes through that REST API, so a script can do it too: create a page
(`POST /v1/pages`), write it (`PUT /v1/pages/{id}/draft`), publish it
(`POST /v1/pages/{id}/publish`), read it (`GET /v1/spaces/{product}/pages/{page}`). The import
has two calls of its own: `POST /v1/import/confluence {url}` answers with a wiki page's title and
HTML (pictures already copied), and `POST /v1/import/match {columns, rows}` answers with the API
request that holds a table's rows, or 204 when none does. Turning a document into blocks happens
in the browser.

| To | Call |
| --- | --- |
| List a page's versions, read one, restore one into the draft | `GET /v1/pages/{id}/versions`, `GET .../versions/{n}`, `POST .../versions/{n}/restore` |
| See the addresses that still open a page | `GET /v1/pages/{id}/addresses` |
| Move a page to another product | `POST /v1/pages/{id}/move {spaceId}` |
| Make, read or turn off a preview link; read a draft through one | `POST`, `GET`, `DELETE /v1/pages/{id}/preview`; `GET /v1/preview/{token}` |
| Tag a page; list the tags; list a tag's pages | `PUT /v1/pages/{id}/draft {content, tags}`; `GET /v1/tags`; `GET /v1/pages?tag=how-to` |
| Keep the glossary | `GET /v1/glossary?q=`, `POST /v1/glossary`, `PUT`, `DELETE /v1/glossary/{id}` |
| Keep onboarding paths | `GET /v1/paths`, `GET /v1/paths/{slug}`, `POST /v1/paths`, `PUT`, `DELETE /v1/paths/{id}` |
| Keep shared blocks (each answers with the pages that show it) | `GET /v1/shared`, `POST /v1/shared {block, name}`, `PUT`, `DELETE /v1/shared/{id}` |
| Read an API's reference as data | `GET /v1/connections/{id}/reference` |

A page shows a shared block with `{"type": "shared", "options": {"sharedId": "..."}}`, a diagram
with `{"type": "diagram", "markdown": "flowchart LR ..."}`, and an API's reference with
`{"type": "apiref", "options": {"connectionId": "..."}}`.

Adding a new kind of view is the only change that needs code: add it to
`frontend/src/views/catalog.ts`, write its renderer, and add the type to
`backend/.../composer/ViewCatalog.java` so the composer can use it. A feature that custom HTML
pages should get goes in `frontend/src/views/frameRuntime.js` and in the skill
(`backend/src/main/resources/agent/SKILL.md`), so people's own AI agents learn it the same day.

## Tests

```bash
cd backend && ./gradlew test
cd frontend && npm test
```

`e2e/claims.js` checks every claim on this page against the running demo in a real browser: it
adds a product, makes pages every way there is, brings documents in, edits, publishes, restores a
version, renames and moves a page, shares a block, walks a path, builds an API reference, drops in
an AI-built HTML page, breaks an API and watches the guardian catch it. Start the demo fresh, then (with [Playwright](https://playwright.dev) installed):

```bash
node e2e/claims.js                      # 47 claims and the console, about ten minutes, screenshots in e2e/out
python3 e2e/demo.py e2e/out demo.html   # the same run as one scrollable page (needs Pillow)
```

## Not built yet

- **Sign-in and permissions.** There are no accounts. Anyone who can open the portal can edit it.
- **A checked Devin run.** The Devin connection is unit tested; the demo runs on the local drafter.
  What Devin is told about diagrams, shared blocks, API references, the glossary and tags, and how
  its answer is cleaned, is unit tested too, but no real Devin session has built such a page.
- **A real MongoDB server.** Everything was run on the demo's in-memory store.
- **An API reference from a real-world OpenAPI document.** The reader handles OpenAPI 3 and
  Swagger 2, `$ref`, `allOf` and nested fields, and takes YAML as well as JSON, but it has only
  been run against the demo API's JSON document. `oneOf` and `anyOf` show their first choice only.
- **One reader's things on every device.** Favourites, recently viewed and progress along a path
  live in the browser until there are accounts.
- **A checked Confluence import.** The import has only been run against the demo's stand-in wiki,
  never against a real Confluence site, so expect rough edges there. It reads one page per link: a
  whole space, a zip export, Word and PDF files are not read. Wiki macros other than panels, code,
  status labels and expanders are not understood; whatever text they show comes in as text.
- **Not chosen yet:** a broken-link check, a trash for deleted pages, comments, notifications, a
  service catalog, scorecards, docs kept in Git, an audit log.
- **From the plan:** Action blocks and living maps (deferred), a message to the owner when a page
  goes stale, drag-to-bind and autocomplete in the API tools, graph and schema views.
