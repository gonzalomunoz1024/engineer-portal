package com.engineerportal.imports;

import com.engineerportal.assets.Asset;
import com.engineerportal.assets.AssetRepository;
import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionService;
import com.engineerportal.connections.Operation;
import com.engineerportal.imports.ConfluenceLinks.Call;
import com.engineerportal.imports.ConfluenceLinks.Doc;
import com.engineerportal.imports.ConfluenceLinks.Ref;
import com.engineerportal.imports.TableMatcher.Candidate;
import com.engineerportal.invoke.InvokeRequest;
import com.engineerportal.invoke.InvokeResult;
import com.engineerportal.invoke.InvokeService;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

/**
 * Brings documents that live somewhere else into the portal: reads a Confluence page through a
 * connection (so its token stays in the environment, like every other secret), keeps its pictures,
 * and finds the tables that an API could fill from now on.
 */
@Service
public class ImportService {

    static final int MAX_IMAGES = 40;
    static final Set<String> IMAGE_TYPES = Set.of("image/png", "image/jpeg", "image/gif", "image/webp");
    /** How many list operations of one connection are sampled to learn what the API returns. */
    static final int MAX_SAMPLED = 40;
    static final Duration SHAPES_TTL = Duration.ofMinutes(10);

    private final ConnectionService connections;
    private final InvokeService invoke;
    private final AssetRepository assets;

    private volatile Shapes shapes;

    private record Shapes(List<Candidate> candidates, Instant until) {}

    public ImportService(ConnectionService connections, InvokeService invoke, AssetRepository assets) {
        this.connections = connections;
        this.invoke = invoke;
        this.assets = assets;
    }

    /** @param html the page as plain HTML, its pictures already copied into the portal */
    public record Imported(String title, String html, String source, int images, int imagesMissed) {}

    // ---- a Confluence page, from its link --------------------------------------------------------

    public Mono<Imported> confluence(String link) {
        Ref ref = ConfluenceLinks.parse(link);
        return connectionFor(ref).flatMap(c -> fetch(c, ConfluenceLinks.calls(ref), 0)
                .flatMap(doc -> keepImages(c, ref, doc.html())
                        .map(kept -> new Imported(doc.title(), kept.html(), link.trim(), kept.saved(), kept.missed()))));
    }

    private Mono<Connection> connectionFor(Ref ref) {
        return connections.all().filter(c -> ref.origin().equalsIgnoreCase(origin(c.baseUrl()))).collectList()
                .flatMap(found -> {
                    if (found.isEmpty()) {
                        String host = URI.create(ref.origin()).getHost();
                        return Mono.error(new IllegalArgumentException("The portal has no connection to " + host
                                + " yet. Add one in the Hub under Connections, with " + ref.origin() + ref.context()
                                + " as its address and the environment variable that holds the token. Then paste the link again."));
                    }
                    // several connections on one host: take the one that points at the wiki itself
                    String wiki = ref.origin() + ref.context();
                    return Mono.just(found.stream().filter(c -> wiki.startsWith(c.baseUrl())).findFirst().orElse(found.get(0)));
                });
    }

    private Mono<Doc> fetch(Connection c, List<Call> calls, int i) {
        if (i >= calls.size())
            return Mono.error(new IllegalArgumentException("That page could not be read. Check that it exists and that the connection's token may see it."));
        Call call = calls.get(i);
        return invoke.invoke(new InvokeRequest(c.id(), "GET", call.url(), call.params(), null, null, null, true))
                .flatMap(r -> {
                    Doc doc = r.ok() ? ConfluenceLinks.read(r.body()) : null;
                    if (doc != null && doc.html() != null) return Mono.just(doc);
                    if (r.status() == 401 || r.status() == 403)
                        return Mono.error(new IllegalArgumentException("Confluence refused the connection's token (" + r.status()
                                + "). Check the token in the environment variable the connection names."));
                    return fetch(c, calls, i + 1);
                });
    }

    record Kept(String html, int saved, int missed) {}

    private static final Pattern IMG = Pattern.compile("<img\\b[^>]*>", Pattern.CASE_INSENSITIVE);
    private static final Pattern SRC = Pattern.compile("\\bsrc\\s*=\\s*\"([^\"]+)\"", Pattern.CASE_INSENSITIVE);

    /** The addresses of the page's own pictures, as written in the HTML. Smileys and outside images are left alone. */
    static List<String> pictures(String html, String origin) {
        Set<String> out = new LinkedHashSet<>();
        Matcher img = IMG.matcher(html);
        while (img.find() && out.size() < MAX_IMAGES) {
            String tag = img.group();
            if (tag.contains("emoticon")) continue;
            Matcher src = SRC.matcher(tag);
            if (!src.find()) continue;
            String s = src.group(1);
            if (s.startsWith("data:")) continue;
            if (s.startsWith("/") && !s.startsWith("//") || s.startsWith(origin + "/")) out.add(s);
        }
        return new ArrayList<>(out);
    }

    /** Copies the page's pictures into the portal, so the new page does not depend on the old wiki. */
    private Mono<Kept> keepImages(Connection c, Ref ref, String html) {
        List<String> found = pictures(html, ref.origin());
        if (found.isEmpty()) return Mono.just(new Kept(html, 0, 0));
        return Flux.fromIterable(found)
                .concatMap(src -> {
                    String address = src.replace("&amp;", "&");
                    String url = address.startsWith("/") ? ref.origin() + address : address;
                    return invoke.download(c, url)
                            .filter(d -> IMAGE_TYPES.contains(d.contentType()) && d.bytes().length > 0)
                            .flatMap(d -> assets.save(new Asset(null, fileName(url), d.contentType(), d.bytes().length, d.bytes(), Instant.now())))
                            .map(a -> Map.entry(src, "/v1/assets/" + a.id()))
                            .defaultIfEmpty(Map.entry(src, ""));
                })
                .collectList()
                .map(done -> {
                    String out = html;
                    int saved = 0;
                    for (Map.Entry<String, String> e : done) {
                        if (e.getValue().isEmpty()) continue;
                        out = out.replace("\"" + e.getKey() + "\"", "\"" + e.getValue() + "\"");
                        saved++;
                    }
                    return new Kept(out, saved, done.size() - saved);
                });
    }

    private static String fileName(String url) {
        String path = URI.create(url.replace(" ", "%20")).getPath();
        String name = path == null ? "" : path.substring(path.lastIndexOf('/') + 1);
        return name.isBlank() ? "image" : name;
    }

    private static String origin(String url) {
        try {
            URI u = URI.create(url);
            return u.getScheme() + "://" + u.getHost() + (u.getPort() > 0 ? ":" + u.getPort() : "");
        } catch (RuntimeException e) {
            return "";
        }
    }

    // ---- tables an API could fill ----------------------------------------------------------------

    /** The API list that already holds what this table says, if there is one. */
    public Mono<Optional<TableMatcher.Match>> match(List<String> columns, List<List<String>> rows) {
        return candidates().map(all -> TableMatcher.best(columns, rows, all));
    }

    /** Every list the connected APIs return, learned from one sample each and remembered for a while. */
    Mono<List<Candidate>> candidates() {
        Shapes have = shapes;
        if (have != null && have.until().isAfter(Instant.now())) return Mono.just(have.candidates());
        return connections.all()
                .flatMap(c -> connections.operations(c.id()).onErrorReturn(List.of())
                        .flatMapMany(ops -> Flux.fromIterable(ops).filter(ImportService::plainList).take(MAX_SAMPLED))
                        .flatMap(op -> sample(c, op), 4), 2)
                .collectList()
                .doOnNext(all -> shapes = new Shapes(all, Instant.now().plus(SHAPES_TTL)));
    }

    /** A read that needs nothing from the caller: no id in the path, no required parameter. */
    static boolean plainList(Operation op) {
        return "GET".equals(op.method()) && !op.path().contains("{")
                && (op.params() == null || op.params().stream().noneMatch(Operation.Param::required));
    }

    private Mono<Candidate> sample(Connection c, Operation op) {
        return invoke.invoke(new InvokeRequest(c.id(), "GET", op.path(), null, null, null, null, false))
                .filter(InvokeResult::ok)
                .flatMap(r -> Mono.justOrEmpty(candidate(c, op, r.body())))
                .onErrorResume(e -> Mono.empty());
    }

    /** Finds the list in a response (the response itself, or a list one or two levels down) and its fields. */
    @SuppressWarnings("unchecked")
    static Candidate candidate(Connection c, Operation op, Object body) {
        String path = listPath(body, "", 0);
        if (path == null) return null;
        Object list = body;
        for (String part : path.isEmpty() ? new String[0] : path.split("\\."))
            list = ((Map<String, Object>) list).get(part);
        Map<String, List<String>> fields = new LinkedHashMap<>();
        int seen = 0;
        for (Object item : (List<Object>) list) {
            if (!(item instanceof Map<?, ?> row) || seen++ >= 50) continue;
            row.forEach((k, v) -> {
                if (v instanceof Map || v instanceof List) return;
                fields.computeIfAbsent(String.valueOf(k), x -> new ArrayList<>()).add(Objects.toString(v, ""));
            });
        }
        if (fields.size() < 2) return null;
        return new Candidate(c.id(), c.name(), op.method(), op.path(), op.summary(), path, fields);
    }

    private static String listPath(Object body, String prefix, int depth) {
        if (body instanceof List<?> l) return !l.isEmpty() && l.get(0) instanceof Map ? prefix : null;
        if (!(body instanceof Map<?, ?> map) || depth > 2) return null;
        for (Map.Entry<?, ?> e : map.entrySet()) {
            if (e.getValue() instanceof List<?> l && !l.isEmpty() && l.get(0) instanceof Map)
                return prefix.isEmpty() ? String.valueOf(e.getKey()) : prefix + "." + e.getKey();
        }
        for (Map.Entry<?, ?> e : map.entrySet()) {
            if (!(e.getValue() instanceof Map)) continue;
            String found = listPath(e.getValue(), prefix.isEmpty() ? String.valueOf(e.getKey()) : prefix + "." + e.getKey(), depth + 1);
            if (found != null) return found;
        }
        return null;
    }
}
