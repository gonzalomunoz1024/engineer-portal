package com.engineerportal.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One team's documentation: a home in the portal where the team keeps its own pages.
 * Spaces are data: adding one is a write, not a deploy.
 *
 * @param icon   one emoji or short glyph shown on the team card
 * @param accent a CSS colour token name (blue, green, orange, violet, pink, teal, gray)
 * @param landingPageId optional page rendered at the space's root
 * @param kind   team (default): a team's own documentation. "role" is kept only for older data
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
