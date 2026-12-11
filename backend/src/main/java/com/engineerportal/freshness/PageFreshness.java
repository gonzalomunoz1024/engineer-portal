package com.engineerportal.freshness;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * One page's health as readers and owners see it: a 0-100 score (the freshness ring) plus the
 * specific issues behind it, each one fixable from the Hub.
 *
 * @param level       good (80+), warning (50-79), critical (under 50)
 * @param reviewState ok, soon, overdue or unset
 */
public record PageFreshness(
        String pageId,
        String spaceId,
        String spaceSlug,
        String pageSlug,
        String title,
        String owner,
        int score,
        String level,
        List<BlockCheck> blocks,
        LocalDate reviewBy,
        String reviewState,
        long helpful,
        long feedbackTotal,
        long views,
        Instant checkedAt,
        List<String> issues) {}
