package com.engineerportal.composer;

import com.engineerportal.agent.AgentSkill;
import com.engineerportal.common.NotFoundException;
import com.engineerportal.config.PortalProperties;
import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionService;
import com.engineerportal.connections.Operation;
import com.engineerportal.content.Block;
import com.engineerportal.content.ContentDtos.CreatePage;
import com.engineerportal.content.ContentDtos.SaveDraft;
import com.engineerportal.content.ContentService;
import com.engineerportal.content.Page;
import com.engineerportal.content.PageContent;
import com.engineerportal.content.QuerySpec;
import com.engineerportal.content.Variable;
import com.engineerportal.invoke.InvokeRequest;
import com.engineerportal.invoke.InvokeService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

/**
 * Feature 4, the AI page composer. An author describes a page in plain words; the backend gathers
 * the connection's operations and a real sample response, then asks Devin (through the Devin API)
 * to return the page as structured output. The result is an ordinary draft the author edits.
 */
@Service
public class ComposerService {

    private static final Logger log = LoggerFactory.getLogger(ComposerService.class);
    private static final Set<String> FINAL_DEVIN = Set.of("finished", "blocked", "stopped");
    private static final int SAMPLE_CHARS = 8_000;
    private static final java.time.Duration POLL_EVERY = java.time.Duration.ofSeconds(10);
    private static final java.time.Duration MAX_WAIT = java.time.Duration.ofMinutes(45);

    private final ComposeJobRepository jobs;
    private final ConnectionService connections;
    private final InvokeService invoke;
    private final ContentService content;
    private final DevinPort devin;
    private final PortalProperties.Devin settings;
    private final JsonMapper json;
    private final AgentSkill skill;

    public ComposerService(ComposeJobRepository jobs, ConnectionService connections, InvokeService invoke,
                           ContentService content, DevinPort devin, PortalProperties props, JsonMapper json,
                           AgentSkill skill) {
        this.skill = skill;
        this.jobs = jobs;
        this.connections = connections;
        this.invoke = invoke;
        this.content = content;
        this.devin = devin;
        this.settings = props.devin();
        this.json = json;
    }

    public Map<String, Object> info() {
        return Map.of("provider", settings.configured() ? "devin" : "local", "devinConfigured", settings.configured());
    }

    public Mono<ComposeJob> start(ComposeRequest asked) {
        if (asked.prompt() == null || asked.prompt().isBlank())
            return Mono.error(new IllegalArgumentException("Describe the page you want"));
        if (asked.spaceId() == null || asked.spaceId().isBlank())
            return Mono.error(new IllegalArgumentException("Pick a product for the page"));
        if (asked.html()) return startHtml(asked);

        Mono<Connection> conn = asked.connectionId() == null || asked.connectionId().isBlank()
                ? connections.all().next() : connections.get(asked.connectionId());
        return conn.map(java.util.Optional::of).defaultIfEmpty(java.util.Optional.empty()).flatMap(c -> {
            Mono<List<Operation>> allOps = c.isPresent()
                    ? connections.operations(c.get().id()).onErrorReturn(List.of()) : Mono.just(List.of());
            return allOps.flatMap(ops -> {
                // no call chosen: start from the operation that best matches the request
                Operation picked = asked.path() == null || asked.path().isBlank()
                        ? LocalHtmlDrafter.pick(asked.prompt(), ops)
                        : ops.stream().filter(o -> o.path().equals(asked.path())).findFirst().orElse(null);
                String path = asked.path() == null || asked.path().isBlank() ? (picked == null ? null : picked.path()) : asked.path();
                String method = asked.path() == null || asked.path().isBlank() ? (picked == null ? null : "GET") : asked.method();
                ComposeRequest req = new ComposeRequest(asked.prompt(), asked.spaceId(),
                        c.map(Connection::id).orElse(null), method, path, asked.params(), asked.format());
                Mono<Object> sample = c.isPresent() && path != null
                        ? invoke.invoke(new InvokeRequest(c.get().id(), method, path, req.params(), null, null,
                                null, true)).map(r -> r.ok() && r.body() != null ? r.body() : (Object) "")
                        : Mono.just("");
                return sample.flatMap(sb -> draftBlocks(req, c.orElse(null), ops, "".equals(sb) ? null : sb,
                        picked == null ? null : picked.summary()));
            });
        });
    }

    private Mono<ComposeJob> draftBlocks(ComposeRequest req, Connection c, List<Operation> ops, Object sampleBody,
                                         String viewTitle) {
        Instant now = Instant.now();
        if (!settings.configured()) {
            PageContent draft = sanitize(LocalDrafter.draft(req, sampleBody, viewTitle), req.connectionId());
            return jobs.save(new ComposeJob(null, req, "local", "READY", null, null, null, draft, null, null, now, now));
        }
        String prompt = prompt(req, c, ops, sampleBody);
        return devin.start("Portal page: " + LocalDrafter.titleFrom(req.prompt()), prompt, ViewCatalog.outputSchema())
                .flatMap(s -> jobs.save(new ComposeJob(null, req, "devin", "RUNNING", s.id(), s.url(),
                        "working", null, null, null, now, now)))
                .onErrorResume(e -> failedToStart(req, e, now));
    }

    private Mono<ComposeJob> failedToStart(ComposeRequest req, Throwable e, Instant now) {
        log.warn("Devin session failed to start: {}", e.toString());
        return jobs.save(new ComposeJob(null, req, "devin", "FAILED", null, null, null, null,
                "Devin could not start a session. " + reason(e), null, now, now));
    }

    /** What went wrong, in words an author can act on. */
    static String reason(Throwable e) {
        if (e instanceof org.springframework.web.reactive.function.client.WebClientResponseException w) {
            int status = w.getStatusCode().value();
            if (status == 401 || status == 403) return "The Devin key was refused; ask a portal admin to check it.";
            if (status == 402 || status == 429) return "The Devin account is out of capacity right now; try again later.";
            return "Devin answered " + status + ".";
        }
        return "Devin could not be reached.";
    }

    /**
     * An HTML page. Devin gets the same skill people hand their own agents, plus the request and a
     * real sample; without a Devin key the local drafter writes the page from that sample.
     */
    Mono<ComposeJob> startHtml(ComposeRequest asked) {
        Mono<Connection> conn = asked.connectionId() == null || asked.connectionId().isBlank()
                ? connections.all().next() : connections.get(asked.connectionId());
        return conn.map(java.util.Optional::of).defaultIfEmpty(java.util.Optional.empty()).flatMap(c -> {
            Mono<List<Operation>> ops = c.isPresent() ? connections.operations(c.get().id()).onErrorReturn(List.of()) : Mono.just(List.of());
            return ops.flatMap(list -> {
                Operation op = asked.path() != null && !asked.path().isBlank()
                        ? new Operation("GET", asked.path(), null, null, List.of())
                        : LocalHtmlDrafter.pick(asked.prompt(), list);
                ComposeRequest req = new ComposeRequest(asked.prompt(), asked.spaceId(), c.map(Connection::id).orElse(null),
                        op == null ? null : "GET", op == null ? null : op.path(), asked.params(), "html");
                Mono<Object> sample = c.isPresent() && op != null
                        ? invoke.invoke(new InvokeRequest(c.get().id(), "GET", op.path(), asked.params(), null, null, null, true))
                                .map(r -> r.ok() && r.body() != null ? r.body() : (Object) "")
                        : Mono.just("");
                return sample.flatMap(sb -> {
                    Object body = "".equals(sb) ? null : sb;
                    Instant now = Instant.now();
                    if (!settings.configured()) {
                        String html = LocalHtmlDrafter.html(req.prompt(), req.connectionId(), op, body, json);
                        return jobs.save(new ComposeJob(null, req, "local", "READY", null, null, null,
                                htmlPage(LocalDrafter.titleFrom(req.prompt()), null, html), null, null, now, now));
                    }
                    return skill.render().flatMap(md -> devin.start("Portal page: " + LocalDrafter.titleFrom(req.prompt()),
                                    htmlPrompt(md, req, body), htmlSchema()))
                            .flatMap(s -> jobs.save(new ComposeJob(null, req, "devin", "RUNNING", s.id(), s.url(),
                                    "working", null, null, null, now, now)))
                            .onErrorResume(e -> failedToStart(req, e, now));
                });
            });
        });
    }

    static PageContent htmlPage(String title, String summary, String html) {
        return new PageContent(title == null || title.isBlank() ? "Untitled page" : title, summary, List.of(),
                List.of(new Block(UUID.randomUUID().toString().substring(0, 8), "html", null, html, null, null, null)));
    }

    String htmlPrompt(String skillMd, ComposeRequest req, Object sample) {
        StringBuilder sb = new StringBuilder();
        sb.append("""
                You are building one page for Engineering Portal. Follow the skill below exactly. Do not write
                code in a repository or open pull requests. Your only output is the structured output described
                at the end: write it as soon as you have a first version, improve it, and set "done": true when finished.

                """);
        sb.append("## What the author wants\n").append(req.prompt().trim()).append("\n\n");
        if (req.connectionId() != null && req.path() != null)
            sb.append("A good starting point is portal.get('").append(req.connectionId()).append("', '").append(req.path())
                    .append("'), but use any API in the skill that serves the request better.\n\n");
        if (sample != null)
            sb.append("## Sample response from GET ").append(req.path()).append("\n```json\n")
                    .append(truncate(toJson(sample))).append("\n```\n\n");
        sb.append("## The skill\n\n").append(skillMd).append("\n\n");
        sb.append("""
                ## Structured output
                {"title": "...", "summary": "one sentence", "html": "<!doctype html>...the whole page...", "done": false}
                """);
        return sb.toString();
    }

    static Map<String, Object> htmlSchema() {
        Map<String, Object> str = Map.of("type", "string");
        return Map.of("type", "object",
                "properties", Map.of("title", str, "summary", str, "html", str, "done", Map.of("type", "boolean")),
                "required", List.of("title", "html"));
    }

    @SuppressWarnings("unchecked")
    PageContent parseHtml(Object structured) {
        Object o = structured;
        if (o instanceof String s && !s.isBlank()) {
            try {
                o = json.readValue(s, Object.class);
            } catch (RuntimeException e) {
                return null;
            }
        }
        if (!(o instanceof Map<?, ?> m) || !(m.get("html") instanceof String h) || h.isBlank()) return null;
        return htmlPage(m.get("title") instanceof String t ? t : null, m.get("summary") instanceof String su ? su : null, h);
    }

    /** Reads the job, polling Devin when it is still working. */
    public Mono<ComposeJob> get(String id) {
        return jobs.findById(id).switchIfEmpty(Mono.error(new NotFoundException("Compose job", id))).flatMap(job -> {
            if (!"devin".equals(job.provider()) || !"RUNNING".equals(job.status()) || job.sessionId() == null)
                return Mono.just(job);
            Instant now = Instant.now();
            // browsers poll every few seconds; Devin asks for 10 to 30 seconds between reads
            if (job.updatedAt() != null && job.updatedAt().isAfter(now.minus(POLL_EVERY))) return Mono.just(job);
            if (job.createdAt() != null && job.createdAt().isBefore(now.minus(MAX_WAIT)))
                return jobs.save(job.with("FAILED", job.devinStatus(), null,
                        "Devin did not finish within " + MAX_WAIT.toMinutes() + " minutes. Open the session to see where it stopped."));
            return devin.state(job.sessionId()).flatMap(st -> {
                PageContent draft = job.request().html() ? parseHtml(st.structuredOutput())
                        : parse(st.structuredOutput(), job.request().connectionId());
                boolean complete = draft != null && (FINAL_DEVIN.contains(st.status()) || doneFlag(st.structuredOutput()));
                String status = complete ? "READY"
                        : "expired".equals(st.status()) || (FINAL_DEVIN.contains(st.status()) && draft == null) ? "FAILED"
                        : "RUNNING";
                String error = "FAILED".equals(status) ? "Devin ended the session without a page draft" : null;
                return jobs.save(job.with(status, st.status(), draft, error));
            }).onErrorResume(e -> {
                // a refused key will never recover; anything else may be a blip, so keep waiting
                if (e instanceof org.springframework.web.reactive.function.client.WebClientResponseException w
                        && w.getStatusCode().is4xxClientError() && w.getStatusCode().value() != 429)
                    return jobs.save(job.with("FAILED", job.devinStatus(), null, "Devin stopped answering. " + reason(e)));
                return jobs.save(job.with("RUNNING", job.devinStatus(), null, null));
            });
        });
    }

    /** Turns the drafted content into a new draft page in the chosen space. */
    public Mono<Page> apply(String id) {
        return get(id).flatMap(job -> {
            if (job.draft() == null) return Mono.error(new IllegalArgumentException("The draft is not ready yet"));
            if (job.pageId() != null) return content.page(job.pageId());
            PageContent d = job.draft();
            return content.create(new CreatePage(job.request().spaceId(), d.title(), null, d.summary(), null))
                    .flatMap(p -> content.saveDraft(p.id(), new SaveDraft(d, null, null, null, null, null)))
                    .flatMap(p -> jobs.save(job.applied(p.id())).thenReturn(p));
        });
    }

    // ---- prompt ---------------------------------------------------------------------------------

    String prompt(ComposeRequest req, Connection c, List<Operation> ops, Object sample) {
        StringBuilder sb = new StringBuilder();
        sb.append("""
                You are drafting one page for Engineering Portal, an internal documentation hub where every page is
                built from live API calls. Do not write code or open pull requests. Your only output is the
                structured output described at the end. Write it as soon as you have a first draft, then improve it,
                and set "done": true when you are finished.

                Style: plain words, short sentences, no marketing tone. Lead with what the reader can do or learn.
                Prefer one or two strong views over many weak ones. Put short explanations in prose blocks between
                views. Use page variables (such as resourceId) for anything a reader would want to change, and
                reference them in query paths or params as {{name}}.

                """);
        sb.append("## The author's request\n").append(req.prompt().trim()).append("\n\n");
        if (c != null) {
            sb.append("## API connection\nUse connectionId \"").append(c.id()).append("\" in every query. Name: ")
                    .append(c.name()).append(". ");
            if (c.description() != null) sb.append(c.description());
            sb.append("\nPaths are relative to the connection's base URL.\n\n");
        }
        if (!ops.isEmpty()) {
            sb.append("## Operations available (from its OpenAPI document)\n");
            ops.stream().limit(80).forEach(o -> {
                sb.append("- ").append(o.method()).append(' ').append(o.path());
                if (o.summary() != null) sb.append(" — ").append(o.summary());
                if (!o.params().isEmpty()) {
                    sb.append(" (params: ");
                    sb.append(String.join(", ", o.params().stream()
                            .map(p -> p.name() + (p.required() ? "*" : "") + " in " + p.in()).toList()));
                    sb.append(')');
                }
                sb.append('\n');
            });
            sb.append('\n');
        }
        if (sample != null) {
            sb.append("## Sample response from ").append(req.method() == null ? "GET" : req.method()).append(' ')
                    .append(req.path()).append("\n```json\n").append(truncate(toJson(sample))).append("\n```\n\n");
        }
        sb.append("## View catalog\n").append(ViewCatalog.CONTRACT).append('\n');
        sb.append("""
                ## Structured output
                Keep the structured output updated with exactly this JSON shape (JSON Schema below). Transforms are
                JSONata expressions evaluated against the raw response; leave transform empty to use the response as is.

                """);
        sb.append("```json\n").append(toJson(ViewCatalog.outputSchema())).append("\n```\n");
        return sb.toString();
    }

    // ---- parsing Devin's output -----------------------------------------------------------------

    @SuppressWarnings("unchecked")
    PageContent parse(Object structured, String connectionId) {
        Object o = structured;
        if (o instanceof String s && !s.isBlank()) {
            try {
                o = json.readValue(s, Object.class);
            } catch (RuntimeException e) {
                return null;
            }
        }
        if (!(o instanceof Map<?, ?> m) || !(m.get("blocks") instanceof List<?>)) return null;
        try {
            PageContent pc = json.convertValue(m, PageContent.class);
            return sanitize(pc, connectionId);
        } catch (RuntimeException e) {
            log.warn("Devin output did not match the page shape: {}", e.getMessage());
            return null;
        }
    }

    private static boolean doneFlag(Object structured) {
        return structured instanceof Map<?, ?> m && Boolean.TRUE.equals(m.get("done"));
    }

    /** Keeps only known view types, assigns ids, and pins queries to the chosen connection. */
    static PageContent sanitize(PageContent pc, String connectionId) {
        List<Block> blocks = new ArrayList<>();
        for (Block b : pc.blocks()) {
            if (b == null || !ViewCatalog.TYPES.contains(b.type())) continue;
            QuerySpec q = b.query();
            if (q != null && connectionId != null && (q.connectionId() == null || q.connectionId().isBlank()))
                q = new QuerySpec(connectionId, q.method(), q.path(), q.params(), q.headers(), q.body(), q.cacheTtlSeconds());
            blocks.add(new Block(UUID.randomUUID().toString().substring(0, 8), b.type(), b.title(), b.markdown(), q,
                    b.transform(), b.options()));
        }
        List<Variable> vars = pc.variables().stream().filter(v -> v.name() != null && !v.name().isBlank()).toList();
        return new PageContent(pc.title() == null ? "Untitled page" : pc.title(), pc.summary(), vars, blocks);
    }

    private String toJson(Object o) {
        try {
            return json.writerWithDefaultPrettyPrinter().writeValueAsString(o);
        } catch (RuntimeException e) {
            return String.valueOf(o);
        }
    }

    private static String truncate(String s) {
        return s.length() <= SAMPLE_CHARS ? s : s.substring(0, SAMPLE_CHARS) + "\n… (truncated)";
    }
}
