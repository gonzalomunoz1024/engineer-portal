#!/usr/bin/env python3
"""Builds the one-page walkthrough of the LightSpeed site from a check run (needs Pillow).

  node e2e/site.js out          (BUILDER=1 and AXE=... for the full run)
  python3 e2e/walkthrough.py out walkthrough.html
"""
import sys, json, base64, io, html, datetime
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
results = json.load(open(src + '/results.json'))
passed = sum(1 for r in results if r['ok'])

def img(name, width=1500):
    im = Image.open(f'{src}/{name}.jpg').convert('RGB')
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=80, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode(), im.width, im.height

PRINT = len(sys.argv) > 3 and sys.argv[3] == 'print'   # a version to turn into a PDF: long captures are cut into page-sized pieces

def slices(name, alt, caption):
    im = Image.open(f'{src}/{name}.jpg').convert('RGB')
    im = im.resize((1500, round(im.height * 1500 / im.width)), Image.LANCZOS) if im.width > 1500 else im
    step, parts, y = 1750, [], 0
    while y < im.height:
        piece = im.crop((0, y, im.width, min(y + step, im.height)))
        if piece.height < 60 and parts:
            break
        buf = io.BytesIO(); piece.save(buf, 'JPEG', quality=80, optimize=True)
        parts.append((base64.b64encode(buf.getvalue()).decode(), piece.width, piece.height)); y += step
    out = []
    for i, (data, w, h) in enumerate(parts):
        cap = f'<figcaption>{caption}</figcaption>' if i == 0 else f'<figcaption>Continued, part {i + 1} of {len(parts)}.</figcaption>'
        out.append(f'<figure class="shot piece">{cap}<img src="data:image/jpeg;base64,{data}" width="{w}" height="{h}" alt="{html.escape(alt)}{"" if i == 0 else ", continued"}"></figure>')
    return ''.join(out)

def shot(name, alt, caption, tall=False, phone=False):
    if PRINT and tall:
        return slices(name, alt, caption)
    data, w, h = img(name, 520 if phone else 1500)
    cls = 'shot' + (' tall' if tall else '') + (' phone' if phone else '')
    hint = '<span class="hint">Scroll inside the frame to see the whole page</span>' if tall else ''
    inner = f'<img src="{data}" width="{w}" height="{h}" alt="{html.escape(alt)}" >'
    if tall:
        inner = f'<div class="scroller" tabindex="0" role="group" aria-label="{html.escape(alt)}">{inner}</div>'
    return f'<figure class="{cls}">{inner}<figcaption>{caption}{hint}</figcaption></figure>'

def section(id, kicker, title, lead, body):
    return f'<section id="{id}"><p class="kicker">{kicker}</p><h2>{title}</h2><p class="lead">{lead}</p>{body}</section>'

S = []

S.append(section('summary', 'In one minute', 'What this is',
 'LightSpeed now has a documentation website. It explains the product to someone who has never seen it, teaches it with a tutorial you move through page by page, documents the API, and gives infrastructure providers a guided way to describe what they offer.',
 '''<div class="cards">
 <div class="card"><h3>Home</h3><p>What LightSpeed is and does, in plain words taken from the Executive Product Brief, with clear next steps.</p></div>
 <div class="card"><h3>Tutorial</h3><p>The existing "From an API to a self-service workflow" guide, split into ten pages with a visible path through the four steps.</p></div>
 <div class="card"><h3>API documentation</h3><p>How the API is shaped, how to sign in, and every endpoint with an example to copy.</p></div>
 <div class="card"><h3>Provider discovery</h3><p>New. A provider hands over an OpenAPI file, or answers a short form, and gets their nouns and actions ready for LightSpeed.</p></div>
 </div>
 <p>Everything shown below is a real capture of the running site, taken by an automated browser check on ''' + datetime.date.today().strftime('%B %d, %Y').replace(' 0', ' ') + f'''. That check passed <strong>{passed} of {len(results)}</strong> points; the full list is at the end.</p>
 <div class="note"><strong>How to read this page.</strong> Each part starts with what was asked for, then shows what was built. Where something is still a draft or needs a decision, it says so in a yellow box like the ones on the site itself. The last two parts list what we need from the team and the questions we would like feedback on.</div>'''))

S.append(section('feedback', 'Why it changed', 'The feedback, and what was done about each point',
 'The earlier portal was a page-building tool in the style of a wiki. The feedback asked for something simpler: a website. This table takes each point of that feedback in turn.',
 '''<div class="table"><table>
 <thead><tr><th>What was asked</th><th>What was built</th><th>Status</th></tr></thead><tbody>
 <tr><td>A website that does not look or feel like a wiki</td><td>A branded site with a red header, the company wordmark and product name, and a left navigation, modelled on the Dispatch site.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>Start with two things: API documentation and the tutorial</td><td>Both are built, plus the home page that leads to them.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>The tutorial should be easy to move through, not one long scrolling page</td><td>Ten pages. Every step page shows the four steps, which one you are on, what is done, a list of the sections on the page, and Previous and Next.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>Top or left navigation</td><td>Left navigation that collapses to icons, and becomes a slide-out menu on a phone. Search is in the header.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>Meet WCAG AA where possible</td><td>Built to WCAG 2.2 AA and checked on every page with an automated accessibility tool: no violations found. A manual screen reader pass is still to do.</td><td><span class="ok">Done</span> <span class="draft">Manual pass open</span></td></tr>
 <tr><td>Brand colours and typography</td><td>Brand red #D71E28 with white text, gold accent line. The brand typeface is named first and used when the computer has it; we could not open Brand Central to confirm the rest of the palette.</td><td><span class="draft">Needs brand review</span></td></tr>
 <tr><td>The shell as a reusable component</td><td>The shell is one component that takes a brand, a navigation tree and a search list. Another product's site can use it unchanged.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>Home page content from the Executive Product Brief, with calls to action</td><td>The brief's explanation of LightSpeed, shortened for a first-time reader, with six calls to action into the tutorial and the API documentation. The flywheel and executive takeaway were left out as not right for this audience.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>Write for someone with no context</td><td>A "Key concepts" page explains the four ideas before the steps. Every page says what it is for in its first sentence.</td><td><span class="ok">Done</span></td></tr>
 <tr><td>Guided mode</td><td>Left for later, as the feedback suggested.</td><td><span class="later">Later</span></td></tr>
 <tr><td>New: a Provider discovery page</td><td>Built with our own page builder rather than hand-coded, and shown inside the site.</td><td><span class="ok">Done</span></td></tr>
 </tbody></table></div>'''))

S.append(section('shell', 'Part 1', 'The website shell',
 'The frame around every page. It is the piece the feedback asked to be reusable, so it was built first and everything else sits inside it.',
 shot('tutorial-overview', 'The tutorial overview page inside the site shell', '<strong>The shell.</strong> A red header with the wordmark, the product name and search. A left navigation that lists every page, with the tutorial steps numbered. The page in the middle. A gold line under the header echoes the Dispatch site.')
 + '<div class="two">'
 + shot('nav-collapsed', 'The navigation collapsed to icons', '<strong>Collapsed.</strong> The menu button folds the navigation to three icons, like Dispatch, and the page gets the room. The choice is remembered.')
 + shot('search', 'Search results for the word vault', '<strong>Search.</strong> Type a word, or press the / key first. It finds pages by their title and by any word on them. Here "vault" finds the credentials step.')
 + '</div><div class="three">'
 + shot('phone-home', 'The home page on a phone', '<strong>On a phone.</strong> The same site, one column.', phone=True)
 + shot('phone-nav', 'The navigation open on a phone', '<strong>The menu</strong> slides out and closes with a tap outside or the Escape key.', phone=True)
 + shot('phone-step', 'A tutorial step on a phone', '<strong>A tutorial step</strong> with the four steps stacked.', phone=True)
 + '</div>'
 + '''<h3>Accessibility</h3>
 <ul>
 <li><strong>Colour contrast.</strong> White on brand red is 5.0 to 1, body text on white is 17 to 1, secondary text is 6.9 to 1. AA asks for 4.5 to 1.</li>
 <li><strong>Keyboard.</strong> Everything works without a mouse. The first Tab on any page offers "Skip to main content". Focus is always visible.</li>
 <li><strong>Screen readers.</strong> One main heading per page, named regions (banner, navigation, main, footer), the current page and current step announced, images described.</li>
 <li><strong>Zoom and small screens.</strong> No sideways scrolling at 200% zoom or on a 390 pixel phone, on any page.</li>
 <li><strong>Motion.</strong> Animations switch off for people who ask their system for reduced motion.</li>
 </ul>'''
 + shot('skip-link', 'The skip to main content link showing at the top of the page', '<strong>Skip link.</strong> The first press of Tab shows it. A keyboard or screen reader user jumps past the navigation in one step.')))

S.append(section('home', 'Part 2', 'The home page',
 'The test from the feedback: can someone with no context understand what LightSpeed is, and get to the right place? The page answers "what is it", "how does it work", "why would I use it" and "where do I start", in that order.',
 shot('home', 'The top of the home page', '<strong>The first screen.</strong> One sentence that says what LightSpeed is, a three-box picture of how it works, and two calls to action: start the tutorial, or read the API documentation.')
 + shot('home-full', 'The whole home page', '<strong>The whole page.</strong> What LightSpeed is, how it works (providers use Console, consumers use Studio), two ways to create value, the path from capabilities to outcomes, why teams use it, where to start, and a closing call to action. All wording comes from the Executive Product Brief.', tall=True)
 + '<div class="note"><strong>What was left out of the brief.</strong> The flywheel diagram and the executive takeaway speak to leadership rather than to an engineer arriving for the first time. The brief\'s infographics were rebuilt as simple, accessible HTML rather than pasted in as pictures, so they can be read by a screen reader and stay sharp at any size.</div>'))

S.append(section('tutorial', 'Part 3', 'The tutorial',
 'The team liked the existing tutorial and asked only that it be easier to move through. The content is the same guide; it is now ten pages instead of one, with the path always in view.',
 shot('tutorial-overview-full', 'The tutorial overview page', '<strong>Overview.</strong> What you will build, the four steps as four cards, the lifecycle in one picture, and what comes after the steps.', tall=True)
 + shot('tutorial-concepts', 'The key concepts page', '<strong>Key concepts.</strong> The four ideas (resource type, workflow, resource registry, credential) and the one rule to remember, on a page of their own for readers who are new.')
 + shot('tutorial-step-1', 'Step 1 of the tutorial, create the resource type', '<strong>A step page.</strong> The trail across the top shows all four steps and where you are. "On this page" on the right lists the sections and follows you as you scroll. Each numbered instruction has its screenshot beside it.')
 + shot('tutorial-step-1-full', 'The whole of step 1', '<strong>Step 1 in full.</strong> Five instructions and the common mistakes, word for word from the existing tutorial.', tall=True)
 + shot('on-this-page', 'The on this page list jumping to the add the outputs section', '<strong>Jump within a page.</strong> Clicking "Add the outputs" goes straight there, and the list marks where you are.')
 + shot('tutorial-step-2-full', 'Step 2, connect credentials', '<strong>Step 2, credentials.</strong> Marked optional everywhere it appears, with a link to skip it. The warning never to paste a secret is kept prominent.', tall=True)
 + shot('tutorial-step-3', 'Step 3, create the workflow', '<strong>Step 3.</strong> Steps 1 and 2 now show a green tick in the trail. The yellow box is honest about what is draft: see below.')
 + shot('tutorial-step-4-full', 'Step 4, use the resource', '<strong>Step 4.</strong> The page ends with a large Next button, so there is never a question of where to go.', tall=True)
 + '<div class="two">'
 + shot('tutorial-reference', 'The reference page', '<strong>Reference.</strong> Every field, route and expression from the tutorial in tables.')
 + shot('tutorial-faq', 'The frequently asked questions page', '<strong>FAQ.</strong> Each question is a heading, so "On this page" doubles as the list of questions.')
 + '</div>'
 + '''<div class="note warn"><strong>What is real and what is draft in the tutorial.</strong>
 <ul>
 <li><strong>Word for word from the existing tutorial:</strong> the overview, the four ideas, step 1 (resource type) and step 2 (credentials).</li>
 <li><strong>Outline from the existing tutorial, wording drafted:</strong> step 3 (create workflow) and step 4 (use the resource). We had the summary of each step but not its click-by-click text.</li>
 <li><strong>Placeholders:</strong> Run, and Sandbox and promote. These sections exist in the original but we did not have them.</li>
 <li><strong>Screenshots:</strong> every step shows a labelled frame saying which capture belongs there. Dropping the real image file into a folder makes it appear; no code changes.</li>
 <li>Example host names and Vault paths were replaced with neutral placeholders rather than copying internal ones.</li>
 </ul></div>'''))

S.append(section('api', 'Part 4', 'API documentation',
 'Written for a developer who wants to call LightSpeed from their own code. It starts with the one idea that makes the API predictable, then shows each endpoint.',
 shot('api-overview-full', 'The API documentation overview page', '<strong>Overview.</strong> LightSpeed does not have one fixed list of endpoints: each resource type gets its own routes from a single pattern. The page teaches the pattern, shows it for the tutorial\'s example, and ends with a first call to copy.', tall=True)
 + shot('api-authentication', 'The authentication page', '<strong>Authentication.</strong> Get a token, send it with each request, and what the two common errors mean.')
 + shot('api-reference', 'The API reference page', '<strong>API reference.</strong> One card per endpoint, listed on the right.')
 + shot('api-operation', 'One operation in the API reference', '<strong>One endpoint.</strong> What it does, its parameters and responses on the left; a request to copy and an example response on the right.')
 + '''<div class="note warn"><strong>This section needs the real API specification.</strong> No specification was available, so the routes and methods are the real ones (they come from the tutorial), but the request bodies, responses, host name and sign-in details are illustrative and marked as draft on every page. The reference is drawn from a single OpenAPI file: replace that file with the real one and the page updates itself, with no code to change.</div>'''))

if any(r['name'].startswith('Provider discovery') for r in results):
    S.append(section('discovery', 'Part 5', 'Provider discovery',
     'New. This is the step before LightSpeed. An infrastructure team that wants to offer its service through LightSpeed first has to describe it in LightSpeed\'s terms: nouns (the things it manages) and actions (what can be done to them). This page does that with them.',
     '''<div class="note"><strong>Built with our own tool, not hand-coded.</strong> This page was made with the portal's page builder and published as content. The site simply shows it. To change it, someone edits the page; nothing is redeployed. That is the same capability any team can use to add a page of their own.</div>'''
     + shot('discovery-start', 'The start of provider discovery, with two choices', '<strong>Start: two doors.</strong> A team with an OpenAPI document gives us the file. A team without one describes its service in a short form. Both end at the same result.')
     + shot('discovery-review-full', 'The nouns and actions found in an OpenAPI file', '<strong>With an OpenAPI file.</strong> From a small image service API the page found 2 nouns and 12 actions on its own: container-image (list, create, read, update, delete, scan, promote) and repository. It also read each noun\'s attributes. The team can rename anything, untick what should not be offered, and say who each action is for. A health-check endpoint, which is not a thing anyone manages, is set aside at the bottom rather than guessed at.', tall=True)
     + shot('discovery-manual-full', 'Writing a noun and its actions by hand', '<strong>Without one.</strong> The team types a noun; the plural and the ID are filled in for them. They add actions and attributes. The route LightSpeed will create for each action appears as they type.', tall=True)
     + shot('discovery-result-full', 'The hand over screen with a summary table and files', '<strong>Hand over.</strong> A summary of every noun and action, who it is for, the route it will have in LightSpeed and where it lives in the team\'s API today. Below it, the files: one resource type per noun, in the format LightSpeed stores, and one discovery file. Each action becomes a workflow.', tall=True)
     + '''<h3>Personas</h3><p>Each action carries who it is for: developers, operations, platform, or database administrators. These are the personas LightSpeed workflows already use. The choice travels with the action into the discovery file.</p>
     <div class="note warn"><strong>Limits to know about.</strong>
     <ul>
     <li>The page cannot yet send its result to LightSpeed. Pages in the builder can read from APIs but not write to them, so the result is handed over as files to copy or download. Sending it straight in is the natural next step.</li>
     <li>It reads OpenAPI as JSON, not YAML.</li>
     <li>The rules that find nouns and actions follow common REST conventions. An unusual API will need more correcting by hand, which the review screen is for.</li>
     <li>The route pattern shown follows the tutorial. The infrastructure-automation repository writes custom actions slightly differently, so the team should confirm which one is current.</li>
     </ul></div>'''))

S.append(section('needs', 'Before launch', 'What we need from the team',
 'The structure is finished. These are the things only the team can supply.',
 '''<div class="table"><table><thead><tr><th>What</th><th>Why</th></tr></thead><tbody>
 <tr><td><strong>The real tutorial screenshots</strong></td><td>Every step is waiting for its capture of LightSpeed Studio. They drop into one folder.</td></tr>
 <tr><td><strong>The original text of steps 3 and 4, Run, Sandbox and promote, and the FAQ</strong></td><td>These were drafted or left as placeholders because only steps 1 and 2 were available in full.</td></tr>
 <tr><td><strong>The LightSpeed OpenAPI specification</strong></td><td>To replace the illustrative API reference with the real one.</td></tr>
 <tr><td><strong>How a team signs in to the API</strong></td><td>Token endpoint, grant type, scopes, and how to get a client ID.</td></tr>
 <tr><td><strong>A brand review</strong></td><td>We used brand red and the gold accent. Brand Central was not reachable, so secondary colours and the exact typeface need a check.</td></tr>
 <tr><td><strong>A manual accessibility pass</strong></td><td>Automated checks found nothing, but only a person with a screen reader can confirm AA.</td></tr>
 </tbody></table></div>'''))

S.append(section('questions', 'Your feedback', 'Questions for you',
 'These are the choices where a view from management would help most.',
 '''<ol class="questions">
 <li><strong>Is the home page pitched right?</strong> It is written for an engineer arriving cold. Should it carry more of the business case from the brief, or less?</li>
 <li><strong>Is the tutorial split in the right places?</strong> Ten pages: overview, concepts, four steps, and four follow-ups.</li>
 <li><strong>Left navigation, or top?</strong> We chose left, as Dispatch does, because the tutorial has many pages.</li>
 <li><strong>What should happen to the earlier page builder?</strong> It is still there behind the site and is what Provider discovery is made with, but nothing links to it. Keep it as the way teams add pages, or retire it?</li>
 <li><strong>Provider discovery: where should the result go?</strong> Today it is files to hand over. Should it open a request in LightSpeed directly?</li>
 <li><strong>Personas.</strong> Today a persona is attached to each action in Provider discovery. Should personas also shape what a reader sees elsewhere on the site?</li>
 <li><strong>What comes after this?</strong> Guided mode was named as a later step. Is that still next, or is a Console (provider) tutorial more urgent?</li>
 </ol>'''))

rows = ''.join(f'<tr><td>{"<span class=ok>Pass</span>" if r["ok"] else "<span class=bad>Fail</span>"}</td><td>{html.escape(r["name"])}{"<br><small>" + html.escape(r.get("why", "")) + "</small>" if not r["ok"] else ""}</td></tr>' for r in results)
S.append(section('checks', 'Evidence', f'What was checked: {passed} of {len(results)} passed',
 'An automated script opens the site in a real browser and tries each of these. The pictures on this page are the ones it took while doing so.',
 f'<details{" open" if PRINT else ""}><summary>Show all {len(results)} checks</summary><div class="table"><table><thead><tr><th>Result</th><th>What was checked</th></tr></thead><tbody>{rows}</tbody></table></div></details>'
 + '<p class="small">Not covered by this run: the earlier page builder\'s own test suite, the backend\'s unit tests, the inside of the Provider discovery frame for accessibility rules, and a manual screen reader pass.</p>'))

NAV = [('summary', 'Summary'), ('feedback', 'The feedback'), ('shell', 'Shell'), ('home', 'Home'), ('tutorial', 'Tutorial'), ('api', 'API docs'), ('discovery', 'Provider discovery'), ('needs', 'What we need'), ('questions', 'Questions'), ('checks', 'Checks')]
body = '\n'.join(S)
nav = ''.join(f'<a href="#{i}">{t}</a>' for i, t in NAV if f'id="{i}"' in body)

page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LightSpeed documentation site: walkthrough</title>
<style>
:root{{--red:#d71e28;--red-dark:#a8161e;--gold:#ffcd41;--ink:#1c1b1a;--muted:#55504d;--line:#dcd8d5;--wash:#f6f4f2}}
*{{box-sizing:border-box}}html{{scroll-behavior:smooth}}
body{{margin:0;font:17px/1.6 "Wells Fargo Sans","Helvetica Neue",Helvetica,Arial,sans-serif;color:var(--ink);background:#fff}}
header.top{{background:var(--red);color:#fff;border-bottom:5px solid var(--gold);padding:56px 24px 48px}}
header.top div{{max-width:1080px;margin:0 auto}}
header.top p.k{{margin:0 0 10px;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}}
h1{{margin:0 0 14px;font-size:clamp(32px,5vw,50px);line-height:1.1}}
header.top p.sub{{margin:0;font-size:20px;max-width:60ch}}
nav.toc{{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid var(--line);padding:0 24px;overflow-x:auto}}
nav.toc div{{max-width:1080px;margin:0 auto;display:flex;gap:4px;white-space:nowrap}}
nav.toc a{{padding:13px 12px;color:var(--ink);text-decoration:none;font-size:15px;font-weight:600;border-bottom:3px solid transparent}}
nav.toc a:hover{{border-bottom-color:var(--red);color:var(--red-dark)}}
main{{max-width:1080px;margin:0 auto;padding:0 24px 80px}}
section{{padding:56px 0 8px;border-bottom:1px solid var(--line);scroll-margin-top:52px}}
section:last-child{{border-bottom:0}}
.kicker{{margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--red-dark)}}
h2{{margin:0 0 12px;font-size:clamp(26px,3.4vw,34px);line-height:1.2}}
h3{{margin:32px 0 8px;font-size:20px}}
.lead{{margin:0 0 28px;font-size:20px;color:var(--muted);max-width:68ch}}
p,ul,ol{{max-width:74ch}}li{{margin:6px 0}}
.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:0 0 24px}}
.card{{border:1px solid var(--line);border-top:4px solid var(--red);border-radius:10px;padding:16px 18px}}
.card h3{{margin:0 0 6px;font-size:18px}}.card p{{margin:0;font-size:15px;color:var(--muted)}}
.note{{margin:24px 0;padding:16px 20px;border-radius:8px;border:1px solid #1d4f91;border-left-width:5px;background:#eef4fb;max-width:86ch}}
.note.warn{{border-color:#8a4b00;background:#fff6e0}}.note ul{{margin:8px 0 0;padding-left:20px}}
figure{{margin:28px 0}}
figure img{{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.1)}}
figure.tall .scroller{{max-height:640px;overflow-y:auto;border:1px solid var(--line);border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.1)}}
figure.tall img{{border:0;border-radius:0;box-shadow:none}}
figure.phone img{{max-width:300px;margin:0 auto}}
figcaption{{margin-top:10px;font-size:15.5px;color:var(--muted);max-width:86ch}}figcaption strong{{color:var(--ink)}}
.hint{{display:block;font-size:13px;margin-top:2px}}
.two{{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:24px}}
.three{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px}}
.table{{overflow-x:auto;border:1px solid var(--line);border-radius:8px;margin:16px 0 24px}}
table{{width:100%;border-collapse:collapse;font-size:15.5px}}
th,td{{padding:11px 14px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}}
thead th{{background:var(--wash);font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}}
tbody tr:last-child td{{border-bottom:0}}
.ok,.draft,.later,.bad{{display:inline-block;padding:1px 10px;border-radius:999px;font-size:13px;font-weight:700;white-space:nowrap}}
.ok{{background:#edf7f0;color:#136b3a}}.draft{{background:#fff6e0;color:#8a4b00}}.later{{background:var(--wash);color:var(--muted)}}.bad{{background:#fdf1f1;color:#a8161e}}
.questions li{{margin:14px 0;padding-left:4px}}
details summary{{cursor:pointer;font-weight:700;color:var(--red-dark);padding:8px 0}}
.small{{font-size:14px;color:var(--muted)}}
:focus-visible{{outline:3px solid #1b4fd6;outline-offset:2px}}
footer{{background:var(--wash);border-top:1px solid var(--line);padding:24px;text-align:center;font-size:14px;color:var(--muted)}}
@media print{{nav.toc{{display:none}}figure,.card,.note,tr{{break-inside:avoid}}h2,h3{{break-after:avoid}}section{{padding-top:28px}}figure.piece img{{max-height:8.6in;width:auto;max-width:100%;margin:0 auto}}figure.piece figcaption{{margin:0 0 8px}}header.top,.ok,.draft,.later,.note,thead th,.card{{-webkit-print-color-adjust:exact;print-color-adjust:exact}}}}
</style></head><body>
<header class="top"><div><p class="k">LightSpeed documentation · Walkthrough for review</p>
<h1>The LightSpeed documentation site, end to end</h1>
<p class="sub">What was asked for, what was built, what each page looks like, and what we need from you. About ten minutes to read.</p></div></header>
<nav class="toc" aria-label="Sections"><div>{nav}</div></nav>
<main>
{body}
</main>
<footer>Built from the site as it ran on {datetime.date.today().isoformat()}. Screens are captured automatically; nothing here is a mock-up. Internal use only.</footer>
</body></html>'''
open(out, 'w').write(page)
print(out, round(len(page) / 1e6, 1), 'MB')
