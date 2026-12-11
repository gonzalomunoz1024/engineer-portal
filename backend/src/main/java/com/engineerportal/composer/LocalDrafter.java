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

    /**
     * A first draft without an AI: the request becomes the title and the summary, and the API response
     * becomes the view that fits its shape. An author edits from there.
     *
     * @param viewTitle what the chosen API operation returns, used as the view's heading; may be null
     */
    static PageContent draft(ComposeRequest req, Object sample, String viewTitle) {
        List<Block> blocks = new ArrayList<>();
        String prompt = req.prompt() == null ? "" : req.prompt().trim();
        if (req.connectionId() != null && req.path() != null && sample != null) {
            QuerySpec q = new QuerySpec(req.connectionId(), req.method() == null ? "GET" : req.method(), req.path(),
                    req.params(), null, null, null);
            Block view = viewFor(sample, q);
            String heading = viewTitle == null || viewTitle.isBlank() ? view.title() : viewTitle.trim();
            blocks.add(new Block(view.id(), view.type(), heading, view.markdown(), view.query(), view.transform(), view.options()));
        } else {
            // nothing live to show yet: leave the request on the page so the author has somewhere to start
            blocks.add(block("prose", null, prompt, null, null, null));
        }
        return new PageContent(titleFrom(prompt), summaryFrom(prompt), List.of(), blocks);
    }

    /** The request as one sentence under the title; nothing when it would only repeat the title. */
    static String summaryFrom(String prompt) {
        if (prompt == null || prompt.isBlank()) return null;
        String first = subject(prompt.trim().split("(?<=[.!?])\\s|\\n")[0].trim());
        if (first.isEmpty()) return null;
        String title = titleFrom(prompt);
        if (first.replaceAll("[.!?…]+$", "").equalsIgnoreCase(title.replaceAll("…$", ""))) return null;
        first = abbreviate(first, 160);
        first = first.substring(0, 1).toUpperCase(Locale.ROOT) + first.substring(1);
        return first.matches(".*[.!?…]$") ? first : first + ".";
    }

    /** Drops the asking ("Show me a page that lists the ...") and keeps what the page is about. */
    static String subject(String sentence) {
        return sentence.replaceFirst("(?i)^(please )?((show|list|display|build|create|make|draft|write|give)( me| us)? )?"
                + "((a|an|the) )?((page|dashboard|doc|document|view) )?"
                + "((of|for|about|on|showing|listing|explaining|describing|(that|which) (shows|lists|explains|describes)|to (show|list|explain)) )?"
                + "((a|an|the) )?", "").trim();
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
        String first = subject(prompt.trim().split("[.\\n]")[0].trim());
        // a title is the first clause, not the whole sentence
        if (first.length() > 40) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?i),| so (that )?| because | in order to ").matcher(first);
            if (m.find(16)) first = first.substring(0, m.start());
        }
        first = abbreviate(first.trim(), 60);
        if (first.isEmpty()) return "Untitled page";
        return first.substring(0, 1).toUpperCase(Locale.ROOT) + first.substring(1);
    }

    static String abbreviate(String s, int max) {
        if (s == null) return "";
        if (s.length() <= max) return s;
        // cut between words, never inside one
        int cut = s.lastIndexOf(' ', max - 1);
        return s.substring(0, cut > max / 2 ? cut : max - 1).replaceAll("[\\s,;:]+$", "") + "…";
    }
}
