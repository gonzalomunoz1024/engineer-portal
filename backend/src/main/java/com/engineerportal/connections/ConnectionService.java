package com.engineerportal.connections;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.connections.Operation.Param;
import com.engineerportal.invoke.InvokeRequest;
import com.engineerportal.invoke.InvokeResult;
import com.engineerportal.invoke.InvokeService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@Service
public class ConnectionService {

    private static final Set<String> METHODS = Set.of("get", "post", "put", "patch", "delete");

    private final ConnectionRepository repo;
    private final InvokeService invoke;

    public ConnectionService(ConnectionRepository repo, InvokeService invoke) {
        this.repo = repo;
        this.invoke = invoke;
    }

    public Flux<Connection> all() {
        return repo.findAll().sort(Comparator.comparing(Connection::name, String.CASE_INSENSITIVE_ORDER));
    }

    public Mono<Connection> get(String id) {
        return repo.findById(id).switchIfEmpty(Mono.error(new NotFoundException("Connection", id)));
    }

    public Mono<Connection> save(String id, Connection c) {
        if (c.name() == null || c.name().isBlank()) return Mono.error(new IllegalArgumentException("A connection needs a name"));
        if (c.baseUrl() == null || !c.baseUrl().matches("(?i)^https?://.+"))
            return Mono.error(new IllegalArgumentException("Base URL must start with http:// or https://"));
        String secretProblem = com.engineerportal.invoke.Secrets.problem(c.secretEnv());
        if (secretProblem != null) return Mono.error(new IllegalArgumentException(secretProblem));
        String base = c.baseUrl().trim().replaceAll("/+$", "");
        return repo.save(new Connection(id, c.name().trim(), c.description(), base, c.headers(), c.secretEnv(),
                c.authHeader(), c.authScheme(), c.openApiPath(), c.createdAt() == null ? Instant.now() : c.createdAt()));
    }

    public Mono<Void> delete(String id) {
        return repo.deleteById(id);
    }

    /** Reads the connection's OpenAPI document and lists its operations, grouped by tag. */
    public Mono<List<Operation>> operations(String id) {
        return get(id).flatMap(c -> {
            if (c.openApiPath() == null || c.openApiPath().isBlank()) return Mono.just(List.<Operation>of());
            return invoke.invoke(new InvokeRequest(c.id(), "GET", c.openApiPath(), null, null, null, null, true))
                    .map(r -> r.ok() ? parse(document(r.body())) : List.<Operation>of());
        });
    }

    /**
     * The API's whole reference, read from its OpenAPI document as it is right now. Says why in plain
     * words when there is nothing to read.
     */
    public Mono<ApiReference> reference(String id) {
        return get(id).flatMap(c -> {
            if (c.openApiPath() == null || c.openApiPath().isBlank())
                return Mono.error(new IllegalArgumentException(c.name()
                        + " names no OpenAPI document. Add its path or address to the connection in the Hub."));
            return invoke.invoke(new InvokeRequest(c.id(), "GET", c.openApiPath(), null, null, null, null, true))
                    .flatMap(r -> {
                        if (!r.ok()) return Mono.error(new IllegalArgumentException("The OpenAPI document of "
                                + c.name() + " did not load" + (r.status() > 0 ? " (" + r.status() + ")" : "") + "."));
                        ApiReference ref = ApiReference.from(document(r.body()));
                        if (ref.groups().isEmpty()) return Mono.error(new IllegalArgumentException(
                                "The document at " + c.openApiPath() + " lists no operations. Is it an OpenAPI document?"));
                        return Mono.just(ref.title() != null ? ref
                                : new ApiReference(c.name(), ref.version(), ref.description(), ref.groups()));
                    });
        });
    }

    /** An OpenAPI document as a map. One written in YAML arrives as text and is parsed here. */
    static Object document(Object body) {
        if (!(body instanceof String text) || text.isBlank()) return body;
        try {
            return new org.yaml.snakeyaml.Yaml(new org.yaml.snakeyaml.constructor.SafeConstructor(
                    new org.yaml.snakeyaml.LoaderOptions())).load(text);
        } catch (RuntimeException e) {
            return body;
        }
    }

    public Mono<InvokeResult> test(String id) {
        return get(id).flatMap(c -> invoke.invoke(new InvokeRequest(c.id(), "GET",
                c.openApiPath() == null || c.openApiPath().isBlank() ? "/" : c.openApiPath(),
                null, null, null, null, true)));
    }

    @SuppressWarnings("unchecked")
    static List<Operation> parse(Object doc) {
        List<Operation> ops = new ArrayList<>();
        if (!(doc instanceof Map<?, ?> root) || !(root.get("paths") instanceof Map<?, ?> paths)) return ops;
        ((Map<String, Object>) paths).forEach((path, item) -> {
            if (!(item instanceof Map<?, ?> methods)) return;
            List<Param> shared = params(((Map<String, Object>) methods).get("parameters"));
            ((Map<String, Object>) methods).forEach((method, opObj) -> {
                if (!METHODS.contains(method.toLowerCase(Locale.ROOT)) || !(opObj instanceof Map<?, ?> op)) return;
                List<Param> ps = new ArrayList<>(shared);
                ps.addAll(params(op.get("parameters")));
                Object tags = op.get("tags");
                String tag = tags instanceof List<?> l && !l.isEmpty() ? String.valueOf(l.get(0)) : "Other";
                Object summary = op.get("summary") != null ? op.get("summary") : op.get("operationId");
                ops.add(new Operation(method.toUpperCase(Locale.ROOT), path,
                        summary == null ? null : String.valueOf(summary), tag, ps));
            });
        });
        ops.sort(Comparator.comparing(Operation::tag).thenComparing(Operation::path));
        return ops;
    }

    private static List<Param> params(Object list) {
        List<Param> out = new ArrayList<>();
        if (!(list instanceof List<?> l)) return out;
        for (Object o : l) {
            if (o instanceof Map<?, ?> p && p.get("name") != null) {
                out.add(new Param(String.valueOf(p.get("name")), String.valueOf(p.get("in")),
                        Boolean.TRUE.equals(p.get("required")),
                        p.get("description") == null ? null : String.valueOf(p.get("description"))));
            }
        }
        return out;
    }
}
