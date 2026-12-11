package com.engineerportal.freshness;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * The guardian's latest verdict for one live block. The baseline shape is captured on publish and
 * kept until the next publish, so drift stays visible until someone fixes the page.
 *
 * @param status OK, CHANGED (the API changed shape but the view still renders),
 *               BROKEN (a transform or bound field no longer works), ERROR (the call failed)
 */
@Document("freshness_checks")
public record BlockCheck(
        @Id String id,
        String pageId,
        String blockId,
        String blockTitle,
        String viewType,
        String status,
        String message,
        List<String> missing,
        List<String> changed,
        List<String> brokenFields,
        List<String> baseline,
        Instant baselineAt,
        Instant checkedAt,
        int httpStatus) {

    public static String key(String pageId, String blockId) {
        return pageId + ":" + blockId;
    }
}
