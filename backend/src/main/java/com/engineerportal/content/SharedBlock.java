package com.engineerportal.content;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A block written once and shown on many pages. A page holds a block of type {@code shared} whose
 * {@code options.sharedId} names this record; changing the record changes every page at once.
 *
 * @param block what readers see. Words only: a shared block holds no live request
 */
@Document("shared_blocks")
public record SharedBlock(@Id String id, String name, Block block, Instant updatedAt) {}
