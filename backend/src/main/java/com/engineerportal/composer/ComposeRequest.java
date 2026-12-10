package com.engineerportal.composer;

import java.util.Map;

/**
 * What the author asks for. {@code method}/{@code path}/{@code params} are optional: when given,
 * the composer calls the API first and hands Devin a real sample response.
 *
 * @param format {@code blocks} (default): a page of portal blocks; {@code html}: one HTML page built
 *               from the agent skill, picking the API operation itself when none is given
 */
public record ComposeRequest(
        String prompt,
        String spaceId,
        String connectionId,
        String method,
        String path,
        Map<String, String> params,
        String format) {

    public ComposeRequest(String prompt, String spaceId, String connectionId, String method, String path,
                          Map<String, String> params) {
        this(prompt, spaceId, connectionId, method, path, params, null);
    }

    boolean html() {
        return "html".equalsIgnoreCase(format);
    }
}
