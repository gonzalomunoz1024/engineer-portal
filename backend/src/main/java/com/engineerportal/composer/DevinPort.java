package com.engineerportal.composer;

import java.util.Map;
import reactor.core.publisher.Mono;

/** Outbound port to Devin. The adapter speaks the Devin API; tests and demo mode can swap it. */
public interface DevinPort {

    Mono<Session> start(String title, String prompt, Map<String, Object> outputSchema);

    Mono<SessionState> state(String sessionId);

    record Session(String id, String url) {}

    /**
     * @param status           Devin's status_enum: working, blocked, finished, expired, ...
     * @param structuredOutput the latest structured output Devin has written, or null
     */
    record SessionState(String status, Object structuredOutput) {}
}
