package com.engineerportal.connections;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * An API's reference, read from its OpenAPI document (3.x, or Swagger 2.0): every operation with its
 * parameters, the body it takes and what it answers, in words and one example each. The reference
 * page draws this as it is today, so the page can never fall behind the API.
 */
public record ApiReference(String title, String version, String description, List<Group> groups) {

    public record Group(String name, String description, List<Op> operations) {}

    /** @param id stable within the document: the method and the path */
    public record Op(String id, String method, String path, String summary, String description, boolean deprecated,
                     List<Field> params, Body request, List<Response> responses) {}

    /**
     * A parameter, or one field of a body.
     *
     * @param name for a body field, its path from the top: {@code owner.team}, {@code items[].name}
     * @param in   path, query or header for a parameter; null for a body field
     */
    public record Field(String name, String in, String type, boolean required, String description, Object example) {}

    public record Body(String contentType, boolean required, String description, List<Field> fields, Object example) {}

    public record Response(String status, String description, List<Field> fields, Object example) {}

    private static final List<String> METHODS = List.of("get", "post", "put", "patch", "delete", "head", "options");
    private static final int MAX_DEPTH = 4;
    private static final int MAX_FIELDS = 60;

    /** Reads a parsed OpenAPI document. Anything that is not one gives an empty reference. */
    public static ApiReference from(Object doc) {
        if (!(doc instanceof Map<?, ?> root)) return new ApiReference(null, null, null, List.of());
        Reader r = new Reader(root);
        Map<?, ?> info = map(root.get("info"));
        Map<String, List<Op>> byTag = new LinkedHashMap<>();
        Map<String, String> tagNotes = new LinkedHashMap<>();
        if (root.get("tags") instanceof List<?> tags)
            for (Object t : tags)
                if (t instanceof Map<?, ?> tag && tag.get("name") != null) {
                    byTag.put(str(tag.get("name")), new ArrayList<>());
                    tagNotes.put(str(tag.get("name")), str(tag.get("description")));
                }
        List<String> late = new ArrayList<>();
        map(root.get("paths")).forEach((path, item) -> {
            Map<?, ?> methods = map(r.resolve(item));
            List<Field> shared = r.params(methods.get("parameters"));
            methods.forEach((method, opObj) -> {
                String m = str(method).toLowerCase(Locale.ROOT);
                if (!METHODS.contains(m) || !(opObj instanceof Map<?, ?> op)) return;
                String tag = op.get("tags") instanceof List<?> l && !l.isEmpty() ? str(l.get(0)) : "Other";
                if (!byTag.containsKey(tag)) {
                    byTag.put(tag, new ArrayList<>());
                    late.add(tag);
                }
                List<Field> params = new ArrayList<>(shared);
                for (Field f : r.params(op.get("parameters"))) {
                    params.removeIf(s -> s.name().equals(f.name()) && String.valueOf(s.in()).equals(String.valueOf(f.in())));
                    params.add(f);
                }
                String summary = op.get("summary") != null ? str(op.get("summary")) : str(op.get("operationId"));
                byTag.get(tag).add(new Op(m.toUpperCase(Locale.ROOT) + " " + path, m.toUpperCase(Locale.ROOT), str(path),
                        summary, str(op.get("description")), Boolean.TRUE.equals(op.get("deprecated")),
                        params, r.request(op), r.responses(op.get("responses"))));
            });
        });
        List<Group> groups = new ArrayList<>();
        // the document's own order of tags first; tags it never declared follow, A to Z, with Other last
        late.sort((a, b) -> "Other".equals(a) ? 1 : "Other".equals(b) ? -1 : a.compareToIgnoreCase(b));
        List<String> order = new ArrayList<>(byTag.keySet());
        order.removeAll(late);
        order.addAll(late);
        for (String tag : order) {
            List<Op> ops = byTag.get(tag);
            if (ops.isEmpty()) continue;
            ops.sort((a, b) -> a.path().equals(b.path())
                    ? Integer.compare(METHODS.indexOf(a.method().toLowerCase(Locale.ROOT)), METHODS.indexOf(b.method().toLowerCase(Locale.ROOT)))
                    : a.path().compareTo(b.path()));
            groups.add(new Group(tag, tagNotes.get(tag), ops));
        }
        return new ApiReference(str(info.get("title")), str(info.get("version")), str(info.get("description")), groups);
    }

    /** Walks one document, following its {@code $ref}s. */
    private static final class Reader {
        private final Map<?, ?> root;

        Reader(Map<?, ?> root) {
            this.root = root;
        }

        /** The object a {@code $ref} points at inside this document; anything else comes back as it is. */
        Object resolve(Object o) {
            for (int hops = 0; hops < 8 && o instanceof Map<?, ?> m && m.get("$ref") instanceof String ref; hops++) {
                if (!ref.startsWith("#/")) return Map.of();
                Object at = root;
                for (String part : ref.substring(2).split("/")) {
                    if (!(at instanceof Map<?, ?> here)) return Map.of();
                    at = here.get(part.replace("~1", "/").replace("~0", "~"));
                }
                o = at == null ? Map.of() : at;
            }
            return o;
        }

        List<Field> params(Object list) {
            List<Field> out = new ArrayList<>();
            if (!(list instanceof List<?> l)) return out;
            for (Object raw : l) {
                Map<?, ?> p = map(resolve(raw));
                if (p.get("name") == null || "body".equals(p.get("in")) || "formData".equals(p.get("in"))) continue;
                // OpenAPI 3 keeps the type in "schema"; Swagger 2 puts it on the parameter itself
                Map<?, ?> schema = p.get("schema") != null ? map(resolve(p.get("schema"))) : p;
                Object example = p.get("example") != null ? p.get("example") : schema.get("example") != null
                        ? schema.get("example") : schema.get("default");
                out.add(new Field(str(p.get("name")), str(p.get("in")), type(schema, new HashSet<>()),
                        Boolean.TRUE.equals(p.get("required")) || "path".equals(p.get("in")),
                        str(p.get("description")), example));
            }
            return out;
        }

        Body request(Map<?, ?> op) {
            Map<?, ?> body = map(resolve(op.get("requestBody")));
            if (!body.isEmpty()) {
                Map.Entry<String, Map<?, ?>> media = media(body.get("content"));
                if (media == null) return null;
                Object schema = media.getValue().get("schema");
                return new Body(media.getKey(), Boolean.TRUE.equals(body.get("required")), str(body.get("description")),
                        fields(schema), example(media.getValue(), schema));
            }
            // Swagger 2: the body is a parameter
            if (op.get("parameters") instanceof List<?> l)
                for (Object raw : l) {
                    Map<?, ?> p = map(resolve(raw));
                    if ("body".equals(p.get("in")))
                        return new Body("application/json", Boolean.TRUE.equals(p.get("required")),
                                str(p.get("description")), fields(p.get("schema")), example(Map.of(), p.get("schema")));
                }
            return null;
        }

        List<Response> responses(Object responses) {
            List<Response> out = new ArrayList<>();
            map(responses).forEach((status, raw) -> {
                Map<?, ?> res = map(resolve(raw));
                Map.Entry<String, Map<?, ?>> media = media(res.get("content"));
                // Swagger 2 hangs the schema on the response itself
                Object schema = media != null ? media.getValue().get("schema") : res.get("schema");
                Map<?, ?> holder = media != null ? media.getValue() : res;
                out.add(new Response(str(status), str(res.get("description")), fields(schema),
                        schema == null && holder.get("example") == null && holder.get("examples") == null
                                ? null : example(holder, schema)));
            });
            return out;
        }

        /** The JSON flavour of a body when there is one, else the first it offers. */
        private Map.Entry<String, Map<?, ?>> media(Object content) {
            Map<?, ?> c = map(content);
            if (c.isEmpty()) return null;
            for (Map.Entry<?, ?> e : c.entrySet())
                if (str(e.getKey()).contains("json")) return Map.entry(str(e.getKey()), map(e.getValue()));
            Map.Entry<?, ?> first = c.entrySet().iterator().next();
            return Map.entry(str(first.getKey()), map(first.getValue()));
        }

        /** The example the document gives, else one made from the schema. */
        private Object example(Map<?, ?> holder, Object schema) {
            if (holder.get("example") != null) return holder.get("example");
            if (holder.get("examples") instanceof Map<?, ?> named && !named.isEmpty()) {
                Object first = resolve(named.values().iterator().next());
                // OpenAPI 3 wraps each example in {value}; Swagger 2 maps a media type straight to the example
                return first instanceof Map<?, ?> m && m.containsKey("value") ? m.get("value") : first;
            }
            return schema == null ? null : sample(schema, new HashSet<>(), 0);
        }

        /** Every field of a schema, nested ones by their path, as a flat list a table can show. */
        List<Field> fields(Object schema) {
            List<Field> out = new ArrayList<>();
            if (schema != null) collect("", schema, false, out, new HashSet<>(), 0);
            return out;
        }

        private void collect(String prefix, Object raw, boolean required, List<Field> out, Set<Object> seen, int depth) {
            Map<?, ?> s = merged(raw);
            if (s.isEmpty() || out.size() >= MAX_FIELDS) return;
            boolean cycle = !seen.add(identity(raw));
            if (!prefix.isEmpty())
                out.add(new Field(prefix, null, type(s, new HashSet<>()), required, str(s.get("description")),
                        s.get("example") != null ? s.get("example") : s.get("default")));
            if (!cycle && depth < MAX_DEPTH) {
                if (s.get("properties") instanceof Map<?, ?> props) {
                    List<?> req = s.get("required") instanceof List<?> l ? l : List.of();
                    props.forEach((name, child) -> collect(prefix.isEmpty() ? str(name) : prefix + "." + name, child,
                            req.contains(name), out, seen, depth + 1));
                } else if (s.get("items") != null) {
                    Map<?, ?> items = merged(s.get("items"));
                    // a list of plain values needs no row of its own: "array of string" already says it
                    if (items.get("properties") != null || items.get("items") != null)
                        collect(prefix + "[]", s.get("items"), false, out, seen, depth + 1);
                }
            }
            if (!cycle) seen.remove(identity(raw));
        }

        /** A $ref is told apart by its name, so a schema that contains itself is walked once. */
        private Object identity(Object raw) {
            return raw instanceof Map<?, ?> m && m.get("$ref") != null ? m.get("$ref") : System.identityHashCode(raw);
        }

        /** The schema with its $ref followed and its allOf parts folded in. oneOf and anyOf show their first choice. */
        private Map<?, ?> merged(Object raw) {
            Map<?, ?> s = map(resolve(raw));
            if (s.get("allOf") instanceof List<?> parts) {
                Map<Object, Object> out = new LinkedHashMap<>(s);
                Map<Object, Object> props = new LinkedHashMap<>();
                List<Object> required = new ArrayList<>();
                for (Object part : parts) {
                    Map<?, ?> p = merged(part);
                    p.forEach((k, v) -> { if (!"properties".equals(k) && !"required".equals(k)) out.putIfAbsent(k, v); });
                    if (p.get("properties") instanceof Map<?, ?> pp) props.putAll(pp);
                    if (p.get("required") instanceof List<?> r) required.addAll(r);
                }
                if (s.get("properties") instanceof Map<?, ?> own) props.putAll(own);
                if (s.get("required") instanceof List<?> own) required.addAll(own);
                out.remove("allOf");
                if (!props.isEmpty()) out.put("properties", props);
                if (!required.isEmpty()) out.put("required", required);
                return out;
            }
            for (String choice : List.of("oneOf", "anyOf"))
                if (s.get(choice) instanceof List<?> options && !options.isEmpty() && s.get("properties") == null
                        && s.get("type") == null)
                    return merged(options.get(0));
            return s;
        }

        /** A schema's type in words: {@code string (date-time)}, {@code array of Request}, {@code one of a, b}. */
        String type(Object raw, Set<Object> seen) {
            String named = raw instanceof Map<?, ?> m && m.get("$ref") instanceof String ref
                    ? ref.substring(ref.lastIndexOf('/') + 1) : null;
            Map<?, ?> s = merged(raw);
            if (s.get("enum") instanceof List<?> values && !values.isEmpty())
                return "one of " + String.join(", ", values.stream().limit(8).map(String::valueOf).toList())
                        + (values.size() > 8 ? ", …" : "");
            Object t = s.get("type") instanceof List<?> l ? l.stream().filter(x -> !"null".equals(x)).findFirst().orElse(null)
                    : s.get("type");
            if ("array".equals(t) || (t == null && s.get("items") != null)) {
                if (!seen.add(identity(raw))) return "array";
                return "array of " + type(s.get("items"), seen);
            }
            if (named != null && (t == null || "object".equals(t))) return named;
            if (t == null) return s.get("properties") != null ? "object" : "any";
            return s.get("format") != null ? t + " (" + s.get("format") + ")" : str(t);
        }

        /** A value that fits the schema, for an example nobody wrote. */
        private Object sample(Object raw, Set<Object> seen, int depth) {
            Map<?, ?> s = merged(raw);
            if (s.get("example") != null) return s.get("example");
            if (s.get("default") != null) return s.get("default");
            if (s.get("enum") instanceof List<?> values && !values.isEmpty()) return values.get(0);
            Object t = s.get("type") instanceof List<?> l ? l.stream().filter(x -> !"null".equals(x)).findFirst().orElse(null)
                    : s.get("type");
            if (s.get("properties") instanceof Map<?, ?> props) {
                Map<String, Object> out = new LinkedHashMap<>();
                if (depth >= MAX_DEPTH || !seen.add(identity(raw))) return out;
                props.forEach((name, child) -> out.put(str(name), sample(child, seen, depth + 1)));
                seen.remove(identity(raw));
                return out;
            }
            if ("array".equals(t) || s.get("items") != null)
                return depth >= MAX_DEPTH ? List.of() : List.of(sample(s.get("items"), seen, depth + 1));
            if ("integer".equals(t) || "number".equals(t)) return 0;
            if ("boolean".equals(t)) return true;
            if ("object".equals(t)) return Map.of();
            String format = str(s.get("format"));
            if ("date-time".equals(format)) return "2026-01-01T09:00:00Z";
            if ("date".equals(format)) return "2026-01-01";
            if ("uuid".equals(format)) return "3fa85f64-5717-4562-b3fc-2c963f66afa6";
            if ("email".equals(format)) return "name@example.com";
            if ("uri".equals(format) || "url".equals(format)) return "https://example.com";
            return "string";
        }
    }

    private static Map<?, ?> map(Object o) {
        return o instanceof Map<?, ?> m ? m : Map.of();
    }

    private static String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }
}
