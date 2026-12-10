package com.engineerportal.agent;

import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionService;
import com.engineerportal.connections.Operation;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

/**
 * The skill for AI agents that build HTML pages for the portal: people hand it to their own
 * agent, and the composer hands it to Devin.
 *
 * <p>The rules (look, helper classes, the {@code portal.get} bridge) live in {@code agent/SKILL.md};
 * the list of APIs is filled in live from the portal's connections and their OpenAPI operations, so
 * an agent always sees what this portal can actually call.
 */
@Service
public class AgentSkill {

    private static final int MAX_OPS = 60;

    private final ConnectionService connections;
    private final String template;

    public AgentSkill(ConnectionService connections) {
        this.connections = connections;
        try {
            this.template = new ClassPathResource("agent/SKILL.md").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** SKILL.md, with the live list of APIs filled in. */
    public Mono<String> render() {
        return connections.all()
                .concatMap(c -> connections.operations(c.id())
                        .onErrorReturn(List.of())
                        .map(ops -> describe(c, ops)))
                .collectList()
                .map(parts -> template.replace("{{apis}}", parts.isEmpty()
                        ? "No APIs are connected yet. Ask a portal admin to add one in the Hub, or build a page without live data.\n"
                        : String.join("\n", parts)));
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
