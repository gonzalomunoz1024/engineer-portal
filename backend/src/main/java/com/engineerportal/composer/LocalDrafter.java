package com.engineerportal.composer;

import com.engineerportal.content.Block;
import com.engineerportal.content.PageContent;
import com.engineerportal.content.QuerySpec;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Used when no Devin key is configured, so the composer still works in demo mode. It reads the
 * sample response's shape and picks a sensible view, the same heuristic the Studio uses.
 */
final class LocalDrafter {
    private LocalDrafter() {}

    static PageContent draft(ComposeRequest req, Object sample) {
        List<Block> blocks = new ArrayList<>();
        String title = titleFrom(req.prompt());
        blocks.add(block("prose", null, req.prompt() == null ? "" : req.prompt().trim(), null, null, null));
        if (req.connectionId() != null && req.path() != null) {
            QuerySpec q = new QuerySpec(req.connectionId(), req.method() == null ? "GET" : req.method(), req.path(),
                    req.params(), null, null, null);
            blocks.add(viewFor(sample, q));
        }
        return new PageContent(title, "Drafted from: " + abbreviate(req.prompt(), 120), List.of(), blocks);
    }

    @SuppressWarnings("unchecked")
    static Block viewFor(Object sample, QuerySpec q) {
        String path = null;
        List<?> rows = null;
        if (sample instanceof List<?> l) rows = l;
        else if (sample instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> e : m.entrySet())
                if (e.getValue() instanceof List<?> l && !l.isEmpty() && l.get(0) instanceof Map) {
                    path = String.valueOf(e.getKey());
                    rows = l;
                    break;
                }
        }
        if (rows != null && !rows.isEmpty() && rows.get(0) instanceof Map<?, ?> first) {
            Map<String, Object> item = (Map<String, Object>) first;
            String name = pick(item, "name", "title", "component", "guardrail", "id");
            String status = pick(item, "status", "state", "health", "outcome", "result");
            String date = pick(item, "date", "at", "time", "createdAt", "evaluatedAt", "expiresAt", "releasedAt");
            if (name != null && status != null)
                return block("status", "Status", null, q, path, Map.of("bind", Map.of("name", name, "status", status)));
            if (date != null && name != null)
                return block("timeline", "Timeline", null, q, path, Map.of("bind", Map.of("date", date, "title", name)));
            List<Map<String, Object>> cols = new ArrayList<>();
            for (Map.Entry<String, Object> e : item.entrySet()) {
                if (e.getValue() instanceof Map || e.getValue() instanceof List) continue;
                cols.add(Map.of("field", e.getKey(), "label", label(e.getKey())));
                if (cols.size() == 6) break;
            }
            return block("table", "Results", null, q, path, Map.of("columns", cols));
        }
        if (sample instanceof Map<?, ?>) return block("keyvalue", "Details", null, q, null, Map.of());
        return block("json", "Response", null, q, null, Map.of());
    }

    private static String pick(Map<String, Object> item, String... names) {
        for (String n : names)
            for (String k : item.keySet())
                if (k.equalsIgnoreCase(n) && !(item.get(k) instanceof Map) && !(item.get(k) instanceof List)) return k;
        return null;
    }

    private static Block block(String type, String title, String md, QuerySpec q, String transform, Map<String, Object> opts) {
        return new Block(UUID.randomUUID().toString().substring(0, 8), type, title, md, q, transform,
                opts == null ? null : new LinkedHashMap<>(opts));
    }

    static String label(String key) {
        String spaced = key.replaceAll("([a-z])([A-Z])", "$1 $2").replace('_', ' ').replace('-', ' ');
        return spaced.isEmpty() ? key : spaced.substring(0, 1).toUpperCase(Locale.ROOT) + spaced.substring(1);
    }

    static String titleFrom(String prompt) {
        if (prompt == null || prompt.isBlank()) return "Untitled page";
        String first = prompt.trim().split("[.\\n]")[0];
        first = first.replaceFirst("(?i)^(show|list|display|build|create|make)( me)?( a| the)? ", "");
        first = abbreviate(first, 60);
        return first.substring(0, 1).toUpperCase(Locale.ROOT) + first.substring(1);
    }

    static String abbreviate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max - 1).trim() + "…";
    }
}
