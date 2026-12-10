package com.engineerportal.composer;

import java.util.List;
import java.util.Map;

/**
 * The view catalog as Devin needs to know it: the contract each view expects after the transform,
 * and the structured output schema a drafted page must follow. Mirrors frontend/src/views/catalog.ts.
 */
final class ViewCatalog {
    private ViewCatalog() {}

    static final List<String> TYPES = List.of(
            "prose", "callout", "stat", "table", "list", "status", "timeline", "chart", "keyvalue", "code", "json",
            "terminal", "apicall");

    static final String CONTRACT = """
            Every block is: optional query -> optional JSONata transform -> a view. Field paths in options are
            dot paths relative to each item of the transform output (or to the output object itself).

            - prose: markdown in "markdown". With a query, {{data.<path>}} tokens insert live values.
            - callout: markdown, options.tone = info | success | warning | critical.
            - stat: output is an object. options.bind = {"value": path, "label": path?, "caption": path?};
              options.format = number | percent | duration-ms (optional). options.label = fixed label (optional).
            - table: output is an array of objects. options.columns = [{"field": path, "label": text}].
            - list: output is an array. options.bind = {"title": path, "subtitle": path?, "meta": path?}.
            - status: output is an array. options.bind = {"name": path, "status": path, "detail": path?}.
              Status values like pass/ok/healthy show green, warn/degraded amber, fail/down/error red.
            - timeline: output is an array. options.bind = {"date": path, "title": path, "detail": path?, "kind": path?}.
            - chart: output is an array. options.bind = {"x": path, "y": path, "y2": path?}; options.kind = line | bar.
            - keyvalue: output is an object; every key becomes a row.
            - code: output is a string; options.language = rego | json | yaml | bash | ...
            - json: shows the output as a collapsible tree (use only as a last resort).
            - terminal: commands the reader copies and runs in their own terminal. No query. "markdown" holds the
              commands, one per line; a line that starts with # is a note shown above the next command; {{name}}
              inserts a page variable. options.output = what the reader should see (optional);
              options.variants = [{"label": "macOS", "script": "..."}] for one tab per operating system (optional).
              Use one terminal block per step of a primer, with a short prose block before it.
            - apicall: a request the reader sends with a Send button and sees the response of. The query may use
              any method; put a JSON body in query.body as a string. options.capture = {"variableName": "field.path"}
              saves a field of the response into that page variable, so later steps can use {{variableName}}.
            """;

    static Map<String, Object> outputSchema() {
        Map<String, Object> str = Map.of("type", "string");
        Map<String, Object> query = Map.of(
                "type", "object",
                "properties", Map.of(
                        "connectionId", str,
                        "method", Map.of("type", "string", "enum", List.of("GET", "POST", "PUT", "PATCH", "DELETE")),
                        "path", str,
                        "params", Map.of("type", "object", "additionalProperties", str),
                        "body", str),
                "required", List.of("connectionId", "method", "path"));
        Map<String, Object> block = Map.of(
                "type", "object",
                "properties", Map.of(
                        "type", Map.of("type", "string", "enum", TYPES),
                        "title", str,
                        "markdown", str,
                        "query", query,
                        "transform", str,
                        "options", Map.of("type", "object")),
                "required", List.of("type"));
        Map<String, Object> variable = Map.of(
                "type", "object",
                "properties", Map.of("name", str, "label", str, "defaultValue", str),
                "required", List.of("name"));
        return Map.of(
                "type", "object",
                "properties", Map.of(
                        "title", str,
                        "summary", str,
                        "done", Map.of("type", "boolean"),
                        "variables", Map.of("type", "array", "items", variable),
                        "blocks", Map.of("type", "array", "items", block)),
                "required", List.of("title", "blocks"));
    }
}
