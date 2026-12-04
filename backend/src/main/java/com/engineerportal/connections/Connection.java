package com.engineerportal.connections;

import java.time.Instant;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * An API the portal may call. The secret itself is never stored: {@code secretEnv} names an
 * environment variable the backend reads at call time, and the browser never sees its value.
 *
 * @param authHeader  header that carries the secret (default Authorization)
 * @param authScheme  prefix for the secret, such as Bearer; empty for a raw API key
 * @param openApiPath path (relative to baseUrl) or absolute URL of an OpenAPI document, if any
 */
@Document("connections")
public record Connection(
        @Id String id,
        String name,
        String description,
        String baseUrl,
        Map<String, String> headers,
        String secretEnv,
        String authHeader,
        String authScheme,
        String openApiPath,
        Instant createdAt) {}
