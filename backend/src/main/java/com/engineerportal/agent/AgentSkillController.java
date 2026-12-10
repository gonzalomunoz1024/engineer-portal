package com.engineerportal.agent;

import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionService;
import com.engineerportal.connections.Operation;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

/**
 * The skill people hand to their own AI agent so it can build HTML pages for the portal.
 *
 * <p>The rules (look, helper classes, the {@code portal.get} bridge) live in {@code agent/SKILL.md};
 * the list of APIs is filled in live from the portal's connections and their OpenAPI operations, so
 * an agent always sees what this portal can actually call.
 */
@RestController
@RequestMapping("/v1/agent")
public class AgentSkillController {

    private static final int MAX_OPS = 60;

    private final ConnectionService connections;
    private final String template;

    public AgentSkillController(ConnectionService connections) {
        this.connections = connections;
        try {
            this.template = new ClassPathResource("agent/SKILL.md").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** SKILL.md as text. {@code download=true} asks the browser to save it as a file. */
    @GetMapping(value = "/skill", produces = "text/markdown;charset=UTF-8")
    public Mono<ResponseEntity<String>> skill(@RequestParam(defaultValue = "false") boolean download) {
        return render().map(md -> {
            var res = ResponseEntity.ok().contentType(MediaType.parseMediaType("text/markdown;charset=UTF-8"));
            if (download) res = res.header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"SKILL.md\"");
            return res.body(md);
        });
    }

    Mono<String> render() {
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
