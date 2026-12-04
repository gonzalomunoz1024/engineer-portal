package com.engineerportal.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A navigation home for one audience (a persona). Spaces are data: adding one is a write, not a deploy.
 *
 * @param icon   one emoji or short glyph shown on the persona card
 * @param accent a CSS colour token name (blue, green, orange, violet, pink, teal, gray)
 * @param landingPageId optional page rendered at the space's root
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
        String landingPageId) {}
