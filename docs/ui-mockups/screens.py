"""Illustrative mock screens of the platform console, used in the demo docs.

Regenerate:  python3 docs/ui-mockups/screens.py && node docs/ui-mockups/render.js
They are stand-ins: replace each image with a real screenshot when the console exists.
"""
import html, json, os, pathlib

OUT = pathlib.Path(__file__).parent / "html"
OUT.mkdir(exist_ok=True)

CSS = """
*{box-sizing:border-box;margin:0}
body{font:14px/1.45 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif;color:#1d1d1f;background:#e9ebef;padding:28px}
.win{width:1040px;border-radius:14px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.06),0 12px 40px rgba(0,0,0,.10);overflow:hidden}
.bar{display:flex;align-items:center;gap:8px;height:40px;padding:0 14px;background:#f6f7f9;border-bottom:1px solid #e6e8ec}
.dot{width:11px;height:11px;border-radius:50%;background:#ff5f57}.dot:nth-child(2){background:#febc2e}.dot:nth-child(3){background:#28c840}
.url{margin-left:18px;flex:1;max-width:520px;height:24px;border-radius:7px;background:#fff;border:1px solid #e3e5e9;font-size:12px;color:#6e6e73;display:flex;align-items:center;padding:0 10px}
.app{display:flex;min-height:520px}
.nav{width:200px;flex:none;background:#fafafb;border-right:1px solid #eef0f3;padding:16px 10px}
.brand{display:flex;align-items:center;gap:8px;font-weight:600;padding:2px 8px 16px}
.logo{width:22px;height:22px;border-radius:6px;background:linear-gradient(135deg,#0a84ff,#5e5ce6)}
.ni{padding:7px 10px;border-radius:8px;color:#424245;margin-bottom:2px}.ni.on{background:#e8f1ff;color:#0a66d8;font-weight:500}
.main{flex:1;padding:26px 30px}
.crumb{font-size:12px;color:#86868b;margin-bottom:4px}
h1{font-size:22px;font-weight:600;letter-spacing:-.01em}
.sub{color:#6e6e73;margin-top:2px}
.row{display:flex;gap:14px}.col{flex:1}
.field{margin-top:16px}.lbl{font-size:12px;font-weight:500;color:#424245;margin-bottom:5px}
.in{height:36px;border:1px solid #d9dce1;border-radius:9px;padding:0 11px;display:flex;align-items:center;justify-content:space-between;background:#fff}
.in.ta{height:64px;align-items:flex-start;padding-top:8px}
.chev:after{content:"⌄";color:#86868b;margin-left:8px}
.seg{display:inline-flex;background:#f1f2f4;border-radius:9px;padding:3px}.seg span{padding:5px 12px;border-radius:7px;color:#424245}.seg .on{background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.1);font-weight:500}
.btns{display:flex;gap:10px;margin-top:22px;align-items:center}
.btn{height:36px;padding:0 16px;border-radius:9px;display:inline-flex;align-items:center;border:1px solid #d9dce1;background:#fff;font-weight:500}
.btn.p{background:#0a84ff;border-color:#0a84ff;color:#fff}
.btn.d{color:#d70015;border-color:#f3c4c8}
.hl{position:relative;box-shadow:0 0 0 3px #fff,0 0 0 6px #ff9f0a}
.step{position:absolute;top:-12px;right:-12px;width:24px;height:24px;border-radius:50%;background:#ff9f0a;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #fff}
.card{border:1px solid #eceef1;border-radius:12px;padding:14px 16px;margin-top:16px}
.kv{display:grid;grid-template-columns:150px 1fr;row-gap:8px;font-size:13px}.kv div:nth-child(odd){color:#86868b}
.pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;padding:2px 9px;border-radius:99px;background:#eaf8ee;color:#248a3d;font-weight:500}
.pill:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.pill.r{background:#fdecee;color:#d70015}.pill.a{background:#fff4e5;color:#c25e00}.pill.g{background:#f1f2f4;color:#6e6e73}
table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#86868b;font-weight:500;padding:8px 10px;border-bottom:1px solid #eceef1}td{padding:10px;border-bottom:1px solid #f3f4f6}
.chk{display:inline-block;width:16px;height:16px;border-radius:5px;border:1.5px solid #c7cbd1;vertical-align:-3px;margin-right:8px}.chk.on{background:#0a84ff;border-color:#0a84ff;position:relative}.chk.on:after{content:"✓";color:#fff;font-size:11px;position:absolute;left:3px;top:-1px}
.tog{display:inline-block;width:34px;height:20px;border-radius:99px;background:#34c759;position:relative;vertical-align:middle}.tog:after{content:"";position:absolute;right:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff}
.tog.off{background:#d9dce1}.tog.off:after{right:auto;left:2px}
.modalbg{background:rgba(0,0,0,.25);position:absolute;inset:0}
.modal{position:absolute;left:50%;top:70px;transform:translateX(-50%);width:460px;background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.25);padding:22px 24px}
.note{margin-top:14px;padding:10px 12px;border-radius:10px;background:#f2f7ff;color:#0a4fa8;font-size:13px}
.warn{background:#fff7eb;color:#8a4b00}
.meter{height:8px;border-radius:99px;background:#eef0f3;overflow:hidden;margin-top:6px}.meter i{display:block;height:100%;background:#34c759}
.tabs{display:flex;gap:18px;border-bottom:1px solid #eceef1;margin-top:18px}.tabs span{padding:8px 0;color:#6e6e73}.tabs .on{color:#1d1d1f;font-weight:500;box-shadow:inset 0 -2px #0a84ff}
.stepper{display:flex;gap:8px;margin-top:18px}.stepper span{flex:1;font-size:12px;padding:8px 10px;border-radius:9px;background:#f4f5f7;color:#6e6e73}.stepper .done{background:#eaf8ee;color:#248a3d}.stepper .on{background:#e8f1ff;color:#0a66d8;font-weight:600}
"""

NAV = ["Requests", "Resources", "Exemptions", "Guardrails", "Suites", "Bundles", "Workflows", "Resource types", "Credentials", "Sandbox"]

def page(name, url, nav, body, modal=""):
    navhtml = "".join(f'<div class="ni{" on" if n == nav else ""}">{n}</div>' for n in NAV)
    doc = f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="win" id="shot"><div class="bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><div class="url">{html.escape(url)}</div></div>
<div class="app" style="position:relative"><div class="nav"><div class="brand"><span class="logo"></span>Platform console</div>{navhtml}</div>
<div class="main">{body}</div>{modal}</div></div></body></html>"""
    (OUT / f"{name}.html").write_text(doc)

def f(label, value, cls="", hl=None):
    s = f'<span class="step">{hl}</span>' if hl else ""
    return f'<div class="field"><div class="lbl">{label}</div><div class="in {cls}{" hl" if hl else ""}">{value}{s}</div></div>'

def btn(t, cls="", hl=None):
    s = f'<span class="step">{hl}</span>' if hl else ""
    return f'<span class="btn {cls}{" hl" if hl else ""}">{t}{s}</span>'

# 1 request a resource
page("request-resource", "console.platform/requests/new", "Requests", f"""
<div class="crumb">Requests</div><h1>New request</h1><div class="sub">Pick what you need. Guardrails check it before anything is created.</div>
<div class="row"><div class="col">{f("Resource type", "postgres-database", "chev", 1)}</div><div class="col">{f("Name", "orders-db")}</div></div>
<div class="row"><div class="col">{f("Team", "payments", "chev")}</div><div class="col">{f("Environment", '<span class="seg"><span class="on">dev</span><span>staging</span><span>prod</span></span>')}</div></div>
<div class="row"><div class="col">{f("Region", "eu-west-1", "chev")}</div><div class="col">{f("Size", "small", "chev")}</div></div>
<div class="note">This request will be checked against the <b>data-protection</b> suite. Usually ready in about 18 minutes.</div>
<div class="btns">{btn("Submit request", "p", 2)}{btn("Cancel")}</div>""")

# 2 change, delete, retry
page("resource-actions", "console.platform/resources/orders-db", "Resources", f"""
<div class="crumb">Resources</div><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h1>orders-db</h1><div class="sub">postgres-database · payments · prod</div></div>
<div class="btns" style="margin-top:0">{btn("Edit", "", 1)}{btn("Re-apply")}{btn("Retry", "", 2)}{btn("Delete", "d", 3)}</div></div>
<div class="card"><div class="kv"><div>Status</div><div><span class="pill r">failed</span></div><div>Last request</div><div>REQ-2410 · Dec 6, 6:00 AM</div><div>Workflow</div><div>provision-database 3.2.0</div><div>Region</div><div>eu-west-1</div><div>Size</div><div>small</div></div></div>
<div class="note"><b>Edit</b> sends a new request with your changes. <b>Re-apply</b> puts back anything changed outside the platform. <b>Retry</b> runs a failed or blocked request again. <b>Delete</b> in prod needs a second approver.</div>""")

# 3 exemption
page("request-exemption", "console.platform/exemptions/new", "Exemptions", f"""
<div class="crumb">Exemptions</div><h1>Request an exemption</h1><div class="sub">One resource, one guardrail, until a date.</div>
<div class="row"><div class="col">{f("Resource", "orders-db", "chev", 1)}</div><div class="col">{f("Guardrail", "public-ingress-blocked", "chev", 2)}</div></div>
<div class="row"><div class="col">{f("Until", "Jan 31, 2027", "chev", 3)}</div><div class="col">{f("Tracking ticket", "PAY-412")}</div></div>
{f("Reason", "Edge migration in progress. The public load balancer moves behind the shared edge in January.", "ta")}
<div class="note warn">Ask for the shortest window that lets you fix the root cause. Risk reviews requests within two working days.</div>
<div class="btns">{btn("Send for review", "p", 4)}{btn("Cancel")}</div>""")

# 4 bundle publish
page("publish-bundle", "console.platform/bundles/guardrails-core", "Bundles", f"""
<div class="crumb">Bundles</div><div style="display:flex;justify-content:space-between"><div><h1>guardrails-core</h1><div class="sub">8 guardrails · signed · live 1.8.2</div></div>
<div class="btns" style="margin-top:0">{btn("Build and sign", "", 1)}{btn("Publish to canary", "p", 2)}</div></div>
<div class="tabs"><span class="on">Versions</span><span>Policies</span><span>Changes</span></div>
<table><tr><th>Version</th><th>Checks</th><th>Signed</th><th>Channel</th><th>Built</th></tr>
<tr><td><b>1.8.3-rc.1</b></td><td><span class="pill">format, tests, coverage 90%</span></td><td>Yes</td><td><span class="pill g">not published</span></td><td>Today, 3:40 PM</td></tr>
<tr><td>1.8.2</td><td><span class="pill">passed</span></td><td>Yes</td><td><span class="pill">stable</span></td><td>Dec 1</td></tr>
<tr><td>1.8.1</td><td><span class="pill">passed</span></td><td>Yes</td><td><span class="pill g">superseded</span></td><td>Nov 18</td></tr></table>
<div class="note">Building formats the Rego, runs every test and signs the bundle. Nothing reaches OPA until you publish.</div>""")

# 5 suite editor
rows = [("encryption-at-rest", True, "block"), ("public-ingress-blocked", True, "block"), ("iam-least-privilege", True, "block"),
        ("backup-retention", True, "warn"), ("tls-1-2-minimum", True, "block"), ("cost-center-required", False, "")]
def seg(e):
    b, w = ("on", "") if e == "block" else ("", "on")
    return f'<span class="seg"><span class="{b}">Block</span><span class="{w}">Warn</span></span>'
trs = "".join(f'<tr><td><span class="chk{" on" if on else ""}"></span>{g}</td><td>{seg(e) if on else ""}</td></tr>' for g, on, e in rows)
page("edit-suite", "console.platform/suites/pci", "Suites", f"""
<div class="crumb">Suites</div><h1>PCI</h1><div class="sub">Card data environments · extends Baseline</div>
<div class="row"><div class="col">{f("Applies to", "Resources tagged data-class: card", "chev")}</div><div class="col">{f("Extends", "Baseline", "chev", 1)}</div></div>
<div style="position:relative" class="card hl"><span class="step">2</span><div class="lbl">Guardrails</div><table style="margin-top:4px">{trs}</table></div>
<div class="btns">{btn("Save suite", "p", 3)}<span style="color:#86868b;font-size:13px">New guardrails start in Warn for a week.</span></div>""")

# 6 test policies
page("test-policies", "console.platform/guardrails/encryption-at-rest/tests", "Guardrails", f"""
<div class="crumb">Guardrails / encryption-at-rest</div><h1>Test before publishing</h1>
<div class="tabs"><span>Policy</span><span class="on">Tests</span><span>Configuration</span><span>History</span></div>
<div class="row"><div class="card col"><div class="lbl">Unit tests</div><div style="font-size:22px;font-weight:600">6 of 6 pass</div><div class="meter"><i style="width:90%"></i></div><div style="font-size:12px;color:#86868b;margin-top:4px">Coverage 90% · needs 80%</div></div>
<div class="card col hl" style="position:relative"><span class="step">2</span><div class="lbl">Replay real requests</div><div style="font-size:22px;font-weight:600">2,914 replayed</div><div style="font-size:13px;color:#424245;margin-top:4px">3 would now be denied · <span style="color:#0a66d8">see them</span></div></div></div>
<div class="btns">{btn("Run tests", "", 1)}{btn("Replay last 7 days")}{btn("Publish to canary", "p", 3)}{btn("Promote to stable")}</div>
<div class="note">Watch canary denials for a day, then promote to stable.</div>""")

# 8 deprecate
modal = f"""<div class="modalbg"></div><div class="modal"><h1 style="font-size:18px">Deprecate 2.8.0</h1><div class="sub">Consumers are reminded every week until the sunset date.</div>
{f("Sunset date", "Mar 1, 2027", "chev", 1)}{f("Move consumers to", "3.2.0 (current)", "chev")}
<div class="note warn">6 teams still use 2.8.0. After the sunset date their requests fail with VERSION_RETIRED.</div>
<div class="btns">{btn("Deprecate", "p", 2)}{btn("Cancel")}</div></div>"""
page("deprecate-version", "console.platform/workflows/provision-database/versions", "Workflows", f"""
<div class="crumb">Workflows / provision-database</div><h1>Versions</h1>
<table><tr><th>Version</th><th>Status</th><th>Teams</th><th></th></tr>
<tr><td>3.2.0</td><td><span class="pill">current</span></td><td>35</td><td></td></tr><tr><td>3.1.4</td><td><span class="pill">supported</span></td><td>0</td><td></td></tr>
<tr><td>2.8.0</td><td><span class="pill">supported</span></td><td>6</td><td style="color:#0a66d8">Deprecate…</td></tr></table>""", modal)

# 9 sandbox run
page("sandbox-run", "console.platform/sandbox", "Sandbox", f"""
<div class="crumb">Sandbox</div><h1>Run in the sandbox</h1><div class="sub">Real guardrails, fake cloud. Everything resets every night.</div>
<div class="row"><div class="col">{f("Workflow", "provision-database", "chev")}</div><div class="col">{f("Version", "4.0.0-beta.1", "chev")}</div></div>
<div class="row"><div class="col">{f("Sandbox", "sandbox-eu", "chev", 1)}</div><div class="col">{f("Example input", "small.json", "chev", 2)}</div></div>
<div class="btns">{btn("Run", "p", 3)}{btn("Run locally (fake cloud only)")}</div>
<table><tr><th>Run</th><th>Version</th><th>Result</th><th>Seconds</th></tr><tr><td>SBX-910</td><td>4.0.0-beta.1</td><td><span class="pill">passed</span></td><td>40</td></tr><tr><td>SBX-915</td><td>3.2.0</td><td><span class="pill">passed</span></td><td>105</td></tr></table>""")

# 10 attach guardrails
rows = [("Baseline", True, ["tagging-standard: Warn"]), ("Data protection", True, []), ("PCI", False, []), ("Network edge", False, [])]
trs = "".join(f'<tr><td><span class="tog{"" if on else " off"}"></span>&nbsp;&nbsp;{n}</td><td>{", ".join(o) or "—"}</td></tr>' for n, on, o in rows)
page("attach-guardrails", "console.platform/workflows/provision-database/guardrails", "Workflows", f"""
<div class="crumb">Workflows / provision-database</div><h1>Guardrails</h1><div class="sub">Every request is checked against these suites before provisioning.</div>
<div class="card hl" style="position:relative"><span class="step">1</span><table style="margin-top:0"><tr><th>Suite</th><th>Overrides</th></tr>{trs}</table></div>
<div class="row"><div class="col">{f("Override a guardrail", "tagging-standard", "chev", 2)}</div><div class="col">{f("Enforcement in dev", '<span class="seg"><span>Block</span><span class="on">Warn</span></span>')}</div></div>
<div class="btns">{btn("Save", "p", 3)}<span style="color:#86868b;font-size:13px">In prod, Guardrail authors own enforcement.</span></div>""")


# ---- guardrail authoring: four steps ---------------------------------------------------------
GSTEPS = ["Document", "Configuration", "External calls", "Policy", "Test and publish"]
def gstepper(on):
    return '<div class="stepper">' + "".join(
        f'<span class="{"done" if i < on else "on" if i == on else ""}">{i + 1} · {n}</span>' for i, n in enumerate(GSTEPS)) + "</div>"
GHEAD = '<div class="crumb">Guardrails / encryption-at-rest</div><h1>Edit guardrail</h1>'

rows = [("resource.id", "string", True), ("resource.type", "string", True), ("resource.encryption.enabled", "boolean", True),
        ("resource.encryption.kms_key", "string", False), ("request.environment", "enum", True), ("request.team", "string", True)]
trs = "".join(f'<tr><td style="font-family:ui-monospace,Menlo,monospace">{n}</td><td>{t}</td><td><span class="tog{"" if r else " off"}"></span></td></tr>' for n, t, r in rows)
page("guardrail-document", "console.platform/guardrails/encryption-at-rest/document", "Guardrails", f"""{GHEAD}{gstepper(0)}
<div class="row"><div class="col">{f("Applies to resource types", "postgres-database, s3-bucket, redis-cache", "chev", 1)}</div><div class="col">{f("Start from", "Paste a sample request", "chev")}</div></div>
<div class="card hl" style="position:relative"><span class="step">2</span><div class="lbl">Input document: what the policy receives</div><table style="margin-top:2px"><tr><th>Path</th><th>Type</th><th>Required</th></tr>{trs}</table>
<div style="color:#0a66d8;margin-top:8px;font-size:13px">+ Add field</div></div>
<div class="btns">{btn("Continue", "p", 3)}</div>""")

crows = [("minimumKeyRotationDays", "number", "90", "365"), ("allowedKeyProviders", "list", "aws-kms, vault", "aws-kms, vault, local"), ("requireCustomerManagedKey", "boolean", "true", "false")]
trs = "".join(f'<tr><td style="font-family:ui-monospace,Menlo,monospace">{k}</td><td>{t}</td><td><div class="in" style="height:30px">{p}</div></td><td><div class="in" style="height:30px">{d}</div></td></tr>' for k, t, p, d in crows)
page("guardrail-configuration", "console.platform/guardrails/encryption-at-rest/configuration", "Guardrails", f"""{GHEAD}{gstepper(1)}
<div class="sub" style="margin-top:14px">Values the policy reads at runtime. Change them here and the next request uses them, with no new Rego.</div>
<div class="card hl" style="position:relative"><span class="step">1</span><table style="margin-top:0"><tr><th>Key</th><th>Type</th><th>prod</th><th>dev</th></tr>{trs}</table>
<div style="color:#0a66d8;margin-top:8px;font-size:13px">+ Add value</div></div>
<div class="btns">{btn("Back")}{btn("Save and continue", "p", 2)}</div>""")

page("guardrail-external-calls", "console.platform/guardrails/encryption-at-rest/external-calls", "Guardrails", f"""{GHEAD}{gstepper(2)}
<div class="sub" style="margin-top:14px">Data fetched before the policy runs, so the policy itself never calls out.</div>
<div class="row"><div class="col">{f("Service", "kms-inventory", "chev", 1)}</div><div class="col">{f("Make it available as", '<span style="font-family:ui-monospace,Menlo,monospace">data.external.kms_key</span>', "", 2)}</div></div>
<div class="row"><div class="col">{f("Look up by", '<span style="font-family:ui-monospace,Menlo,monospace">input.resource.encryption.kms_key</span>', "chev")}</div><div class="col">{f("Cache for", "10 minutes", "chev")}</div></div>
<div class="card"><div class="lbl">Test call</div><div class="kv"><div>key</div><div>alias/orders</div><div>rotationDays</div><div>90</div><div>provider</div><div>aws-kms</div></div></div>
<div class="note warn">If the service does not answer, the request is denied. Keep calls few and rely on the cache.</div>
<div class="btns">{btn("Back")}{btn("Save and continue", "p", 3)}</div>""")

rego = """package guardrails.encryption_at_rest

default allow := false

allow if {
    input.resource.encryption.enabled
    data.external.kms_key.provider in data.config.allowedKeyProviders
    data.external.kms_key.rotationDays <= data.config.minimumKeyRotationDays
}

deny[msg] if {
    not input.resource.encryption.enabled
    msg := sprintf("%s is not encrypted. Turn it on in the request.",
        [input.resource.id])
}"""
code = html.escape(rego).replace("\n", "<br>").replace(" ", "&nbsp;")
page("guardrail-policy", "console.platform/guardrails/encryption-at-rest/policy", "Guardrails", f"""{GHEAD}{gstepper(3)}
<div class="row" style="margin-top:16px"><div class="col" style="min-width:0"><div class="card hl" style="position:relative;margin-top:0;background:#fbfbfd;font:11px/1.6 ui-monospace,Menlo,monospace;color:#1d1d1f;white-space:nowrap"><span class="step">1</span>{code}</div></div>
<div style="flex:none;width:250px"><div class="card hl" style="position:relative;margin-top:0"><span class="step">2</span><div class="lbl">Try it with a sample request</div><div class="in" style="margin-top:6px">orders-db · encryption off</div>
<div style="margin-top:12px"><span class="pill r">deny</span></div><div style="font-size:13px;margin-top:8px">orders-db is not encrypted. Turn it on in the request.</div></div>
<div class="note">Every deny message should tell a person what to change.</div></div></div>
<div class="btns">{btn("Back")}{btn("Save and run tests", "p", 3)}</div>""")

# ---- first workflow: three steps ---------------------------------------------------------------
page("create-resource-type", "console.platform/resource-types/new", "Resource types", f"""
<div class="crumb">Resource types</div><h1>New resource type</h1><div class="sub">What app teams will be able to request.</div>
<div class="row"><div class="col">{f("Name", "widget-store", "", 1)}</div><div class="col">{f("Display name", "Widget store")}</div></div>
{f("Description", "Managed widget storage with backups, private by default", "ta")}
<div class="card hl" style="position:relative"><span class="step">2</span><div class="lbl">Fields a team fills in</div><table style="margin-top:2px"><tr><th>Field</th><th>Type</th><th>Required</th></tr>
<tr><td>name</td><td>string</td><td><span class="tog"></span></td></tr><tr><td>environment</td><td>enum: dev, staging, prod</td><td><span class="tog"></span></td></tr><tr><td>size</td><td>enum: small, medium, large</td><td><span class="tog off"></span></td></tr></table>
<div style="color:#0a66d8;margin-top:8px;font-size:13px">+ Add field</div></div>
<div class="btns">{btn("Create resource type", "p", 3)}</div>""")

page("connect-credentials", "console.platform/credentials/new", "Credentials", f"""
<div class="crumb">Credentials</div><h1>Connect credentials</h1><div class="sub">How your workflow reaches the cloud or service it provisions in. Secrets stay in the vault; workflows only get a reference.</div>
<div class="row"><div class="col">{f("Provider", "AWS", "chev", 1)}</div><div class="col">{f("Name", "widgets-prod")}</div></div>
<div class="row"><div class="col">{f("Role to assume", '<span style="font-family:ui-monospace,Menlo,monospace">arn:aws:iam::4821:role/platform-widgets</span>', "", 2)}</div><div class="col">{f("Environments", '<span class="seg"><span>dev</span><span>staging</span><span class="on">prod</span></span>')}</div></div>
<div class="card"><div class="lbl">Connection test</div><span class="pill">connected</span> <span style="font-size:13px;color:#6e6e73">&nbsp;Assumed the role and listed buckets in eu-west-1</span></div>
<div class="btns">{btn("Test connection", "", 3)}{btn("Save", "p", 4)}</div>""")

steps_rows = [("1", "Validate input", "built in"), ("2", "Create storage", "aws · widgets-prod"), ("3", "Turn on backups", "aws · widgets-prod"), ("4", "Return connection details", "built in")]
trs = "".join(f'<tr><td>{a}</td><td>{b}</td><td>{c}</td></tr>' for a, b, c in steps_rows)
page("build-workflow", "console.platform/workflows/new", "Workflows", f"""
<div class="crumb">Workflows</div><h1>New workflow</h1>
<div class="row"><div class="col">{f("Resource type", "widget-store", "chev", 1)}</div><div class="col">{f("Credentials", "widgets-prod (AWS)", "chev", 2)}</div></div>
<div class="row"><div class="col">{f("Name", "provision-widget-store")}</div><div class="col">{f("Owner team", "platform-widgets", "chev")}</div></div>
<div class="card hl" style="position:relative"><span class="step">3</span><div class="lbl">Steps</div><table style="margin-top:2px"><tr><th>#</th><th>Step</th><th>Uses</th></tr>{trs}</table>
<div style="color:#0a66d8;margin-top:8px;font-size:13px">+ Add step</div></div>
<div class="btns">{btn("Save draft")}{btn("Test in sandbox", "p", 4)}</div>""")

rows = [("guardrails-core", "1.8.2", "8 guardrails", True, "block"), ("guardrails-data", "0.4.3", "3 guardrails", True, "block"),
        ("guardrails-pci", "0.6.0", "5 guardrails", False, ""), ("guardrails-experimental", "0.1.0-rc.2", "canary", False, "")]
trs = "".join(f'<tr><td><span class="chk{" on" if on else ""}"></span><b>{n}</b></td><td>{v}</td><td>{c}</td><td>{seg(e) if on else ""}</td></tr>' for n, v, c, on, e in rows)
page("add-guardrails", "console.platform/workflows/provision-widget-store/guardrails", "Workflows", f"""
<div class="crumb">Workflows / provision-widget-store</div><h1>Add guardrails</h1><div class="sub">Pick the policy bundles your workflow's requests are checked against, before and after provisioning.</div>
<div class="tabs"><span>Steps</span><span class="on">Guardrails</span><span>Versions</span><span>On-call</span></div>
<div class="card hl" style="position:relative"><span class="step">1</span><table style="margin-top:0"><tr><th>Bundle</th><th>Version</th><th>Contains</th><th>Enforcement</th></tr>{trs}</table></div>
<div class="row"><div class="col">{f("Run", '<span class="seg"><span class="on">Before provisioning</span><span>After</span><span>Both</span></span>', "", 2)}</div><div class="col">{f("Follow new versions", "Minor and patch automatically", "chev")}</div></div>
<div class="note">Every request for widget-store is now checked by 11 guardrails. Try one in the sandbox to see them run.</div>
<div class="btns">{btn("Save guardrails", "p", 3)}</div>""")

print(sorted(p.stem for p in OUT.glob("*.html")))
