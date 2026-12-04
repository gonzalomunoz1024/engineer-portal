package com.engineerportal.composer;

import com.engineerportal.content.PageContent;
import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One request to draft a page. Devin works asynchronously, so the job is stored and polled.
 *
 * @param provider devin, or local when no Devin key is configured
 * @param status   RUNNING, READY or FAILED
 */
@Document("compose_jobs")
public record ComposeJob(
        @Id String id,
        ComposeRequest request,
        String provider,
        String status,
        String sessionId,
        String sessionUrl,
        String devinStatus,
        PageContent draft,
        String error,
        String pageId,
        Instant createdAt,
        Instant updatedAt) {

    ComposeJob with(String status, String devinStatus, PageContent draft, String error) {
        return new ComposeJob(id, request, provider, status, sessionId, sessionUrl, devinStatus,
                draft == null ? this.draft : draft, error, pageId, createdAt, Instant.now());
    }

    ComposeJob applied(String pageId) {
        return new ComposeJob(id, request, provider, status, sessionId, sessionUrl, devinStatus, draft, error,
                pageId, createdAt, Instant.now());
    }
}
