package com.engineerportal.invoke;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.common.Templates;
import com.engineerportal.config.PortalProperties;
import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.util.UriComponentsBuilder;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

/**
 * The one door to team APIs. The browser sends a connection id plus a request template; this
 * service resolves variables, adds the connection's secret, applies a timeout and a size cap,
 * shares responses for a short TTL, and returns parsed JSON.
 */
@Service
public class InvokeService {

    private final ConnectionRepository connections;
    private final Environment env;
    private final JsonMapper json;
    private final PortalProperties.Invoke limits;
    private final WebClient http;
    private static final int MAX_CACHED = 2_000;

    private final Map<String, Cached> cache = new ConcurrentHashMap<>();

    public InvokeService(ConnectionRepository connections, Environment env, JsonMapper json, PortalProperties props) {
        this.connections = connections;
        this.env = env;
        this.json = json;
        this.limits = props.invoke();
        this.http = WebClient.builder()
                .codecs(c -> c.defaultCodecs().maxInMemorySize(limits.maxBodyBytes()))
                .build();
    }

    public Mono<InvokeResult> invoke(InvokeRequest req) {
        return invoke(req, null);
    }

    public Mono<InvokeResult> invoke(InvokeRequest req, Integer cacheTtlSeconds) {
        if (req.connectionId() == null || req.connectionId().isBlank())
            return Mono.error(new IllegalArgumentException("Pick a connection first"));
        return connections.findById(req.connectionId())
                .switchIfEmpty(Mono.error(new NotFoundException("Connection", req.connectionId())))
                .flatMap(c -> call(c, req, cacheTtlSeconds));
    }

    private Mono<InvokeResult> call(Connection c, InvokeRequest req, Integer cacheTtlSeconds) {
        Map<String, String> vars = req.variables() == null ? Map.of() : req.variables();
        String method = req.method() == null ? "GET" : req.method().toUpperCase(Locale.ROOT);
        String path = Templates.render(req.path() == null ? "" : req.path(), vars);
        boolean absolute = path.matches("(?i)^https?://.*");
        if (absolute && !path.equals(c.openApiPath()) && !sameOrigin(path, c.baseUrl()))
            return Mono.just(new InvokeResult(false, 0, 0, Instant.now(), false, path, c.name(), null,
                    "Absolute URLs must stay on the connection's own host"));
        String base = absolute ? path : c.baseUrl() + (path.startsWith("/") ? path : "/" + path);

        UriComponentsBuilder uri = UriComponentsBuilder.fromUriString(base);
        Templates.renderAll(req.params(), vars).forEach((k, v) -> {
            if (v != null && !v.isEmpty()) uri.queryParam(k, v);
        });
        String url = uri.encode().build().toUriString();
        Object body = Templates.renderDeep(req.body(), vars);

        Map<String, String> headers = new java.util.LinkedHashMap<>();
        if (c.headers() != null) headers.putAll(Templates.renderAll(c.headers(), vars));
        headers.putAll(Templates.renderAll(req.headers(), vars));

        String key = method + " " + url + " " + headers + " " + Objects.hashCode(body);
        Duration ttl = cacheTtlSeconds != null ? Duration.ofSeconds(cacheTtlSeconds) : limits.defaultCacheTtl();
        if (!req.fresh() && "GET".equals(method)) {
            Cached hit = cache.get(key);
            if (hit != null && hit.expires().isAfter(Instant.now())) return Mono.just(hit.result().asCached());
        }

        String secret = Secrets.allowed(c.secretEnv()) ? env.getProperty(c.secretEnv().trim()) : null;
        if (secret != null) {
            String header = c.authHeader() == null || c.authHeader().isBlank() ? "Authorization" : c.authHeader();
            String scheme = c.authScheme() == null ? "Bearer" : c.authScheme().trim();
            headers.put(header, scheme.isEmpty() ? secret : scheme + " " + secret);
        }

        long started = System.nanoTime();
        WebClient.RequestBodySpec spec = http.method(HttpMethod.valueOf(method)).uri(java.net.URI.create(url))
                .headers(h -> headers.forEach(h::set))
                .accept(MediaType.APPLICATION_JSON, MediaType.ALL);
        WebClient.RequestHeadersSpec<?> ready = body == null || "GET".equals(method)
                ? spec
                : spec.contentType(MediaType.APPLICATION_JSON).bodyValue(body);

        return ready.exchangeToMono(resp -> resp.bodyToMono(String.class).defaultIfEmpty("").map(text -> {
                    long ms = Duration.ofNanos(System.nanoTime() - started).toMillis();
                    int status = resp.statusCode().value();
                    boolean ok = resp.statusCode().is2xxSuccessful();
                    return new InvokeResult(ok, status, ms, Instant.now(), false, redact(url), c.name(), parse(text),
                            ok ? null : "The API answered " + status);
                }))
                .timeout(limits.timeout())
                .onErrorResume(e -> Mono.just(new InvokeResult(false, 0,
                        Duration.ofNanos(System.nanoTime() - started).toMillis(), Instant.now(), false, redact(url),
                        c.name(), null, describe(e))))
                .doOnNext(r -> {
                    if (r.ok() && "GET".equals(method) && !ttl.isZero())
                        cache.put(key, new Cached(r, Instant.now().plus(ttl)));
                    if (cache.size() > MAX_CACHED) {
                        cache.entrySet().removeIf(en -> en.getValue().expires().isBefore(Instant.now()));
                        // still full of live entries: start over rather than grow without bound
                        if (cache.size() > MAX_CACHED) cache.clear();
                    }
                });
    }

    private Object parse(String text) {
        String t = text.strip();
        if (t.startsWith("{") || t.startsWith("[")) {
            try {
                return json.readValue(t, Object.class);
            } catch (RuntimeException ignored) {
                // fall through: return raw text
            }
        }
        return text;
    }

    private static boolean sameOrigin(String a, String b) {
        try {
            java.net.URI x = java.net.URI.create(a), y = java.net.URI.create(b);
            return Objects.equals(x.getScheme(), y.getScheme()) && Objects.equals(x.getHost(), y.getHost())
                    && x.getPort() == y.getPort();
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static String redact(String url) {
        return url.replaceAll("(?i)([?&](?:api[_-]?key|token|secret|password)=)[^&]*", "$1***");
    }

    private static String describe(Throwable e) {
        if (e instanceof java.util.concurrent.TimeoutException) return "The API did not answer in time";
        String m = e.getMessage();
        return m == null ? e.getClass().getSimpleName() : m;
    }

    private record Cached(InvokeResult result, Instant expires) {}
}
