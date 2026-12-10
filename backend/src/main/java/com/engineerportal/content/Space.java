package com.engineerportal.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A navigation home for one audience: a role (persona) or a team that keeps its own docs here.
 * Spaces are data: adding one is a write, not a deploy.
 *
 * @param icon   one emoji or short glyph shown on the persona card
 * @param accent a CSS colour token name (blue, green, orange, violet, pink, teal, gray)
 * @param landingPageId optional page rendered at the space's root
 * @param kind   role (default) or team; the home page lists them in separate sections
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
        String kind) {}
