package com.engineerportal.content;

import java.util.Map;

/**
 * One unit on a page. Every block is the same generic recipe:
 * optional {@link QuerySpec} -> optional JSONata transform -> a renderer chosen by {@code type}.
 *
 * <p>{@code type} names a view from the catalog (prose, callout, stat, table, list, status, timeline,
 * chart, keyvalue, code, json). {@code options} holds that view's settings, including its field
 * bindings: {@code options.bind} (slot -> field path) and, for tables, {@code options.columns}.
 */
public record Block(
        String id,
        String type,
        String title,
        String markdown,
        QuerySpec query,
        String transform,
        Map<String, Object> options) {}
