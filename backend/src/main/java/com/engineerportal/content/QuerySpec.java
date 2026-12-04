package com.engineerportal.content;

import java.util.Map;

/**
 * One request against a connection. String values may contain {{variable}} tokens.
 *
 * @param cacheTtlSeconds how long readers may share a response; null = the portal default
 */
public record QuerySpec(
        String connectionId,
        String method,
        String path,
        Map<String, String> params,
        Map<String, String> headers,
        Object body,
        Integer cacheTtlSeconds) {}
