package com.engineerportal.composer;

import java.util.Map;

/**
 * What the author asks for. {@code method}/{@code path}/{@code params} are optional: when given,
 * the composer calls the API first and hands Devin a real sample response.
 */
public record ComposeRequest(
        String prompt,
        String spaceId,
        String connectionId,
        String method,
        String path,
        Map<String, String> params) {}
