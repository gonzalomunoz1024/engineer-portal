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
 * Devin API v1: POST /v1/sessions starts a session, GET /v1/sessions/{id} reads its status and
 * structured output. Auth is a bearer API key (portal.devin.api-key, usually from DEVIN_API_KEY).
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
        return http.post().uri("/v1/sessions").contentType(MediaType.APPLICATION_JSON).bodyValue(body)
                .retrieve().bodyToMono(MAP)
                .map(r -> new Session(String.valueOf(r.get("session_id")), (String) r.get("url")));
    }

    @Override
    public Mono<SessionState> state(String sessionId) {
        return http.get().uri("/v1/sessions/{id}", sessionId).retrieve().bodyToMono(MAP)
                .map(r -> new SessionState(
                        r.get("status_enum") != null ? String.valueOf(r.get("status_enum")) : String.valueOf(r.get("status")),
                        r.get("structured_output")));
    }
}
