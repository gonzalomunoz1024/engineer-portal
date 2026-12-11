package com.engineerportal.glossary;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One word the organisation uses, and what it means. Readers see the meaning on any page that uses the
 * word, without leaving the page.
 *
 * @param aliases other ways people write the same thing (an acronym, a plural)
 * @param link    where to read more: a portal address such as /s/guardrails/overview, or a full URL
 */
@Document("glossary")
public record Term(@Id String id, String term, List<String> aliases, String meaning, String link, Instant updatedAt) {
    public Term {
        // a list from outside may hold an empty place; it is not a name
        aliases = aliases == null ? List.of() : aliases.stream().filter(java.util.Objects::nonNull).toList();
    }
}
