package com.engineerportal.paths;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Pages to read in order: what a new joiner works through in their first days. The pages stay where
 * they are, in their own products; a path only names them and the order.
 *
 * @param slug the path's address, set when it is made and kept when it is renamed
 */
@Document("paths")
public record LearningPath(@Id String id, String slug, String title, String summary, List<Step> steps,
                           Instant updatedAt) {

    /** @param note one line on why this page is in the path, shown under its title */
    public record Step(String pageId, String note) {}

    public LearningPath {
        steps = steps == null ? List.of() : List.copyOf(steps);
    }
}
