package com.engineerportal.common;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Resolves {{variable}} tokens in request templates. Unknown variables become empty strings. */
public final class Templates {
    private static final Pattern TOKEN = Pattern.compile("\\{\\{\\s*([A-Za-z0-9_.-]+)\\s*}}");

    private Templates() {}

    public static String render(String template, Map<String, String> vars) {
        if (template == null) return null;
        Matcher m = TOKEN.matcher(template);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            String name = m.group(1);
            // {{vars.team}} and {{team}} mean the same thing
            if (name.startsWith("vars.")) name = name.substring(5);
            String v = vars == null ? null : vars.get(name);
            m.appendReplacement(out, Matcher.quoteReplacement(v == null ? "" : v));
        }
        m.appendTail(out);
        return out.toString();
    }

    public static Map<String, String> renderAll(Map<String, String> templates, Map<String, String> vars) {
        Map<String, String> out = new LinkedHashMap<>();
        if (templates != null) templates.forEach((k, v) -> out.put(k, render(v, vars)));
        return out;
    }

    /** Deep-renders string leaves of a JSON-like body (Map / List / String). */
    @SuppressWarnings("unchecked")
    public static Object renderDeep(Object body, Map<String, String> vars) {
        if (body instanceof String s) return render(s, vars);
        if (body instanceof Map<?, ?> map) {
            Map<String, Object> out = new LinkedHashMap<>();
            ((Map<String, Object>) map).forEach((k, v) -> out.put(k, renderDeep(v, vars)));
            return out;
        }
        if (body instanceof List<?> list) return list.stream().map(v -> renderDeep(v, vars)).toList();
        return body;
    }
}
