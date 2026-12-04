package com.engineerportal.content;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("page_versions")
public record PageVersion(@Id String id, String pageId, int version, PageContent content, String note, Instant publishedAt) {}
