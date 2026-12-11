package com.engineerportal.content;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("feedback")
public record Feedback(@Id String id, String pageId, boolean helpful, String comment, Instant at) {}
