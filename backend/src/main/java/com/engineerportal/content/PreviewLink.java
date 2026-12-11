package com.engineerportal.content;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A link that shows a page's draft to whoever holds it, so a reviewer can read a page before it is
 * published. The token is the id: long, random, and never derived from the page.
 */
@Document("preview_links")
public record PreviewLink(@Id String token, String pageId, Instant createdAt) {}
