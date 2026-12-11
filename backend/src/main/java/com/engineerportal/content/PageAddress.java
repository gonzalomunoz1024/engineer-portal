package com.engineerportal.content;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * An address a published page used to have. Readers who still hold the old link are sent to the page
 * where it lives now, so renaming a page or moving it to another product never breaks a link.
 *
 * @param spaceId the product the old address was in
 * @param slug    the page's old address in that product
 */
@Document("page_addresses")
public record PageAddress(@Id String id, String spaceId, String slug, String pageId, Instant since) {}
