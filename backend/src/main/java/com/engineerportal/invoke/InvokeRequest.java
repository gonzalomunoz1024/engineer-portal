package com.engineerportal.invoke;

import com.engineerportal.content.QuerySpec;
import java.util.Map;

/**
 * Run one request through the proxy. {@code variables} fill {{tokens}} in path, params, headers and body.
 *
 * @param fresh true skips the shared cache (the Studio always runs fresh)
 */
public record InvokeRequest(
        String connectionId,
        String method,
        String path,
        Map<String, String> params,
        Map<String, String> headers,
        Object body,
        Map<String, String> variables,
        boolean fresh) {

    public static InvokeRequest of(QuerySpec q, Map<String, String> variables, boolean fresh) {
        return new InvokeRequest(q.connectionId(), q.method(), q.path(), q.params(), q.headers(), q.body(),
                variables, fresh);
    }
}
