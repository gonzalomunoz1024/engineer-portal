package com.engineerportal.assets;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** An uploaded file, such as a screenshot in a page. Stored in Mongo so the portal needs nothing else. */
@Document("assets")
public record Asset(@Id String id, String name, String contentType, long size, byte[] data, Instant uploadedAt) {}
