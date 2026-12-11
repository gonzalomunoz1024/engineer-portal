package com.engineerportal.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One product's documentation: a home in the portal where the team that owns the product keeps its pages.
 * Spaces are data: adding one is a write, not a deploy.
 *
 * @param icon   one emoji or short glyph shown on the product card
 * @param accent a CSS colour token name (blue, green, orange, violet, pink, teal, gray)
 * @param landingPageId optional page rendered at the space's root
 * @param kind   product (default). Older data may say role or team; both read as product
 * @param owner  the team that owns the product, shown on its card
 */
@Document("spaces")
public record Space(
        @Id String id,
        String slug,
        String name,
        String tagline,
        String icon,
        String accent,
        int order,
        String landingPageId,
        String kind,
        String owner) {}
