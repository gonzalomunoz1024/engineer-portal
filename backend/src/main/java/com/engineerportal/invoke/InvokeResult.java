package com.engineerportal.invoke;

import java.time.Instant;

/**
 * What the proxy returns to the browser. {@code body} is parsed JSON when the response was JSON,
 * else the raw text. {@code ok} is false for network errors and non-2xx statuses.
 */
public record InvokeResult(
        boolean ok,
        int status,
        long durationMs,
        Instant fetchedAt,
        boolean cached,
        String url,
        String connectionName,
        Object body,
        String error) {

    InvokeResult asCached() {
        return new InvokeResult(ok, status, durationMs, fetchedAt, true, url, connectionName, body, error);
    }
}
