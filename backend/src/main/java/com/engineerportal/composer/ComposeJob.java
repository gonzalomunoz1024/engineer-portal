package com.engineerportal.composer;

import com.engineerportal.content.PageContent;
import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One request to draft a page. Devin works asynchronously, so the job is stored and polled.
 *
 * @param provider devin, or local when no Devin key is configured
 * @param status   RUNNING, READY or FAILED
 * @param tags     the tags the page will carry when the draft is used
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
        Instant updatedAt,
        List<String> tags) {

    ComposeJob(String id, ComposeRequest request, String provider, String status, String sessionId, String sessionUrl,
               String devinStatus, PageContent draft, String error, String pageId, Instant createdAt, Instant updatedAt) {
        this(id, request, provider, status, sessionId, sessionUrl, devinStatus, draft, error, pageId, createdAt,
                updatedAt, null);
    }

    ComposeJob with(String status, String devinStatus, PageContent draft, String error) {
        return new ComposeJob(id, request, provider, status, sessionId, sessionUrl, devinStatus,
                draft == null ? this.draft : draft, error, pageId, createdAt, Instant.now(), tags);
    }

    ComposeJob tagged(List<String> tags) {
        return new ComposeJob(id, request, provider, status, sessionId, sessionUrl, devinStatus, draft, error,
                pageId, createdAt, updatedAt, tags == null || tags.isEmpty() ? this.tags : tags);
    }

    ComposeJob applied(String pageId) {
        return new ComposeJob(id, request, provider, status, sessionId, sessionUrl, devinStatus, draft, error,
                pageId, createdAt, Instant.now(), tags);
    }
}
