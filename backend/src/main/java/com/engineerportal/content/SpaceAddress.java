package com.engineerportal.content;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** An address a product used to have, so links to it and to its pages survive a new address. */
@Document("space_addresses")
public record SpaceAddress(@Id String id, String slug, String spaceId, Instant since) {}
