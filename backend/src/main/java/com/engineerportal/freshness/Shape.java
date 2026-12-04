package com.engineerportal.freshness;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The structural fingerprint of a JSON value: every path with its type, arrays collapsed to {@code []}.
 * Two responses with the same shape bind the same way, whatever their values are.
 */
public final class Shape {
    private static final int MAX_DEPTH = 8;
    private static final int MAX_PATHS = 800;
    private static final int ARRAY_SAMPLE = 5;

    private Shape() {}

    /** Ordered path -> type, such as {@code $.results[].status -> string}. */
    public static Map<String, String> of(Object json) {
        Map<String, String> out = new LinkedHashMap<>();
        walk(json, "$", out, 0);
        return out;
    }

    /** Mongo-safe encoding ("path|type"), since map keys may not contain dots. */
    public static List<String> encode(Map<String, String> shape) {
        List<String> out = new ArrayList<>(shape.size());
        shape.forEach((k, v) -> out.add(k + "|" + v));
        return out;
    }

    public static Map<String, String> decode(List<String> encoded) {
        Map<String, String> out = new LinkedHashMap<>();
        if (encoded != null) for (String e : encoded) {
            int i = e.lastIndexOf('|');
            if (i > 0) out.put(e.substring(0, i), e.substring(i + 1));
        }
        return out;
    }

    private static void walk(Object v, String path, Map<String, String> out, int depth) {
        if (out.size() >= MAX_PATHS) return;
        String type = typeOf(v);
        String prev = out.get(path);
        if (prev == null || "null".equals(prev)) out.put(path, type);
        if (depth >= MAX_DEPTH) return;
        if (v instanceof Map<?, ?> m) {
            m.forEach((k, child) -> walk(child, path + "." + k, out, depth + 1));
        } else if (v instanceof List<?> l) {
            for (int i = 0; i < Math.min(l.size(), ARRAY_SAMPLE); i++) walk(l.get(i), path + "[]", out, depth + 1);
        }
    }

    static String typeOf(Object v) {
        if (v == null) return "null";
        if (v instanceof Map<?, ?>) return "object";
        if (v instanceof List<?>) return "array";
        if (v instanceof Number) return "number";
        if (v instanceof Boolean) return "boolean";
        return "string";
    }

    /**
     * Resolves a field path relative to a value: {@code a.b}, {@code a[0].b}. Arrays met on the way are
     * searched item by item, so {@code tags.name} matches any tag. Returns true when the field exists.
     */
    public static boolean has(Object value, String path) {
        if (path == null || path.isBlank()) return true;
        return has(value, path.replaceAll("\\[(\\d+)]", ".$1").split("\\."), 0);
    }

    private static boolean has(Object v, String[] parts, int i) {
        if (i == parts.length) return true;
        String part = parts[i];
        if (part.isEmpty()) return has(v, parts, i + 1);
        if (v instanceof Map<?, ?> m) return m.containsKey(part) && has(m.get(part), parts, i + 1);
        if (v instanceof List<?> l) {
            if (part.matches("\\d+")) {
                int idx = Integer.parseInt(part);
                return idx < l.size() && has(l.get(idx), parts, i + 1);
            }
            for (Object item : l) if (has(item, parts, i)) return true;
        }
        return false;
    }
}
