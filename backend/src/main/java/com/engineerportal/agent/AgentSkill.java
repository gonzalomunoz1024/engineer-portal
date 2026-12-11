package com.engineerportal.agent;

import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionService;
import com.engineerportal.connections.Operation;
import com.engineerportal.content.Block;
import com.engineerportal.content.ContentDtos.PageSummary;
import com.engineerportal.content.ContentDtos.SharedView;
import com.engineerportal.content.ContentDtos.TagCount;
import com.engineerportal.content.ContentService;
import com.engineerportal.content.SharedBlockService;
import com.engineerportal.content.Space;
import com.engineerportal.glossary.GlossaryService;
import com.engineerportal.glossary.Term;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

/**
 * The skill for AI agents that build HTML pages for the portal: people hand it to their own
 * agent, and the composer hands it to Devin.
 *
 * <p>The rules (look, helper classes, the {@code portal} bridge) live in {@code agent/SKILL.md}. What
 * this portal holds is filled in live: the APIs and their operations, the shared blocks, the words
 * of the glossary, the tags in use and the pages that can be linked to. An agent always sees what
 * it can actually build on.
 */
@Service
public class AgentSkill {

    private static final int MAX_OPS = 60;
    private static final int MAX_TERMS = 80;
    private static final int MAX_PAGES = 80;

    private final ConnectionService connections;
    private final ContentService content;
    private final SharedBlockService sharedBlocks;
    private final GlossaryService glossary;
    private final String template;

    /** What the portal already holds that a new page can build on. */
    public record Portal(List<SharedView> shared, List<Term> terms, List<TagCount> tags) {
        public static final Portal EMPTY = new Portal(List.of(), List.of(), List.of());

        public Set<String> sharedIds() {
            return shared.stream().map(SharedView::id).collect(Collectors.toSet());
        }
    }

    public AgentSkill(ConnectionService connections, ContentService content, SharedBlockService sharedBlocks,
                      GlossaryService glossary) {
        this.connections = connections;
        this.content = content;
        this.sharedBlocks = sharedBlocks;
        this.glossary = glossary;
        try {
            this.template = new ClassPathResource("agent/SKILL.md").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public Mono<Portal> portal() {
        return Mono.zip(sharedBlocks.all().collectList(), glossary.all(null).collectList(), content.tags().collectList())
                .map(t -> new Portal(t.getT1(), t.getT2(), t.getT3()));
    }

    /** SKILL.md, with what this portal holds filled in. */
    public Mono<String> render() {
        Mono<List<String>> apis = connections.all()
                .concatMap(c -> connections.operations(c.id())
                        .onErrorReturn(List.of())
                        .map(ops -> describe(c, ops)))
                .collectList();
        Mono<String> pages = content.spaces().collectList()
                .zipWith(content.allPages(null).collectList(), AgentSkill::describePages);
        return Mono.zip(apis, portal(), pages).map(t -> {
            Portal portal = t.getT2();
            return template
                    .replace("{{apis}}", t.getT1().isEmpty()
                            ? "No APIs are connected yet. Ask a portal admin to add one in the Hub, or build a page without live data.\n"
                            : String.join("\n", t.getT1()))
                    .replace("{{shared}}", portal.shared().isEmpty()
                            ? "There are no shared blocks yet.\n" : describeShared(portal.shared(), true))
                    .replace("{{glossary}}", portal.terms().isEmpty()
                            ? "The glossary is empty.\n" : describeGlossary(portal.terms()))
                    .replace("{{tags}}", portal.tags().isEmpty()
                            ? "No tags are in use yet. Choose two or three plain words.\n"
                            : "In use now: " + String.join(", ", portal.tags().stream().map(x -> "`" + x.tag() + "`").toList()) + ".\n")
                    .replace("{{pages}}", t.getT3());
        });
    }

    /** The shared blocks, by id, with what each one is and the first words of it. */
    public static String describeShared(List<SharedView> shared, boolean forHtml) {
        StringBuilder sb = new StringBuilder();
        for (SharedView s : shared) {
            sb.append("- `").append(s.id()).append("`: ").append(cell(s.name())).append(" (").append(kind(s.block())).append(')');
            if (forHtml) sb.append(". Write `<div data-portal-shared=\"").append(s.id()).append("\"></div>`");
            sb.append('\n');
        }
        return sb.toString();
    }

    private static String kind(Block b) {
        return switch (b.type() == null ? "" : b.type()) {
            case "callout" -> "a callout";
            case "table" -> "a table";
            case "diagram" -> "a diagram";
            default -> "text";
        };
    }

    /** The organisation's words and what they mean, one per line. */
    public static String describeGlossary(List<Term> terms) {
        StringBuilder sb = new StringBuilder();
        terms.stream().limit(MAX_TERMS).forEach(t -> {
            sb.append("- **").append(cell(t.term())).append("**");
            if (!t.aliases().isEmpty()) sb.append(" (also: ").append(cell(String.join(", ", t.aliases()))).append(')');
            sb.append(": ").append(cell(t.meaning())).append('\n');
        });
        if (terms.size() > MAX_TERMS) sb.append("…and ").append(terms.size() - MAX_TERMS).append(" more.\n");
        return sb.toString();
    }

    /** The published pages, by product, with the address to link to. */
    static String describePages(List<Space> spaces, List<PageSummary> pages) {
        Map<String, List<PageSummary>> bySpace = pages.stream().filter(PageSummary::published)
                .sorted(Comparator.comparing(PageSummary::order).thenComparing(PageSummary::title))
                .collect(Collectors.groupingBy(PageSummary::spaceId));
        StringBuilder sb = new StringBuilder();
        int left = MAX_PAGES;
        for (Space s : spaces) {
            List<PageSummary> mine = bySpace.getOrDefault(s.id(), List.of());
            if (mine.isEmpty() || left <= 0) continue;
            sb.append("**").append(cell(s.name())).append("** (`/s/").append(s.slug()).append("`)\n");
            for (PageSummary p : mine) {
                if (left-- <= 0) break;
                sb.append("- ").append(cell(p.title())).append(": `/s/").append(s.slug()).append('/').append(p.slug()).append("`\n");
            }
            sb.append('\n');
        }
        return sb.isEmpty() ? "No pages are published yet.\n" : sb.toString();
    }

    static String describe(Connection c, List<Operation> ops) {
        StringBuilder sb = new StringBuilder();
        sb.append("### ").append(c.name()).append("\n\n");
        sb.append("Connection id: `").append(c.id()).append("`\n\n");
        if (c.description() != null && !c.description().isBlank()) sb.append(c.description().trim()).append("\n\n");
        List<Operation> gets = ops.stream().filter(o -> "GET".equalsIgnoreCase(o.method())).toList();
        if (gets.isEmpty()) {
            sb.append("This API publishes no OpenAPI document, so its paths are not listed. Ask its owner which GET paths to use.\n");
            return sb.toString();
        }
        sb.append("| Path | What it returns | Parameters |\n| --- | --- | --- |\n");
        gets.stream().limit(MAX_OPS).forEach(o -> sb.append("| `").append(o.path()).append("` | ")
                .append(cell(o.summary())).append(" | ")
                .append(o.params() == null || o.params().isEmpty() ? "" : String.join(", ", o.params().stream()
                        .map(p -> "`" + p.name() + "`" + ("path".equals(p.in()) ? " (in path)" : "") + (p.required() ? " required" : ""))
                        .toList()))
                .append(" |\n"));
        if (gets.size() > MAX_OPS) sb.append("\n…and ").append(gets.size() - MAX_OPS).append(" more.\n");
        return sb.toString();
    }

    private static String cell(String s) {
        return s == null ? "" : s.replace("|", "\\|").replace("\n", " ").trim();
    }
}
