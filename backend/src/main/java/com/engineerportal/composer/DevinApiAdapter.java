package com.engineerportal.composer;

import com.engineerportal.config.PortalProperties;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

/**
 * The Devin API. With an organization id (portal.devin.org-id) it speaks the current v3 API:
 * POST /v3/organizations/{org}/sessions and GET /v3/organizations/{org}/sessions/{id}, with a
 * service-user key. Without one it speaks the legacy v1 API (POST /v1/sessions, GET /v1/sessions/{id}).
 * Both take a JSON Schema for the structured output and return it on the session.
 */
@Component
public class DevinApiAdapter implements DevinPort {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP = new ParameterizedTypeReference<>() {};

    private final PortalProperties.Devin settings;
    private final WebClient http;

    public DevinApiAdapter(PortalProperties props) {
        this.settings = props.devin();
        this.http = WebClient.builder()
                .baseUrl(settings.baseUrl())
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + (settings.apiKey() == null ? "" : settings.apiKey()))
                .codecs(c -> c.defaultCodecs().maxInMemorySize(4 * 1024 * 1024))
                .build();
    }

    @Override
    public Mono<Session> start(String title, String prompt, Map<String, Object> outputSchema) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("prompt", prompt);
        body.put("title", title);
        body.put("structured_output_schema", outputSchema);
        body.put("tags", List.of("engineer-portal", "page-composer"));
        if (settings.maxAcuLimit() != null) body.put("max_acu_limit", settings.maxAcuLimit());
        var request = settings.v3()
                ? http.post().uri("/v3/organizations/{org}/sessions", settings.orgId())
                : http.post().uri("/v1/sessions");
        return request.contentType(MediaType.APPLICATION_JSON).bodyValue(body)
                .retrieve().bodyToMono(MAP)
                .map(r -> new Session(String.valueOf(r.get("session_id")), (String) r.get("url")));
    }

    @Override
    public Mono<SessionState> state(String sessionId) {
        if (settings.v3())
            return http.get().uri("/v3/organizations/{org}/sessions/{id}", settings.orgId(), sessionId)
                    .retrieve().bodyToMono(MAP)
                    .map(r -> new SessionState(v3Status(str(r.get("status")), str(r.get("status_detail"))),
                            r.get("structured_output")));
        return http.get().uri("/v1/sessions/{id}", sessionId).retrieve().bodyToMono(MAP)
                .map(r -> new SessionState(
                        r.get("status_enum") != null ? String.valueOf(r.get("status_enum")) : String.valueOf(r.get("status")),
                        r.get("structured_output")));
    }

    /** v3 reports a status plus a detail; the composer only needs working, finished, blocked or expired. */
    static String v3Status(String status, String detail) {
        if ("error".equals(status)) return "expired";
        if ("finished".equals(detail) || "exit".equals(status) || "suspended".equals(status)) {
            return detail == null || "finished".equals(detail) || "inactivity".equals(detail) || "user_request".equals(detail)
                    ? "finished" : "expired";
        }
        if ("waiting_for_user".equals(detail) || "waiting_for_approval".equals(detail)) return "blocked";
        return "working";
    }

    private static String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }
}
