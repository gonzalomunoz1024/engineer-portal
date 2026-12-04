package com.engineerportal.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Everything an operator can tune without touching code.
 *
 * @param publicUrl  the URL this backend is reachable at; demo connections point back at it
 * @param mongo      embedded = start an in-memory MongoDB wire server (demo / local only)
 * @param seed       demo = load sample spaces, pages and a demo connection when the database is empty
 * @param invoke     outbound call limits for the invoke proxy
 * @param freshness  how often the freshness guardian re-checks published pages
 * @param devin      Devin API settings for the page composer; no apiKey = local demo composer
 */
@ConfigurationProperties(prefix = "portal")
public record PortalProperties(
        String publicUrl,
        Mongo mongo,
        Seed seed,
        Invoke invoke,
        Freshness freshness,
        Devin devin) {

    public record Mongo(boolean embedded, int embeddedPort) {}

    public record Seed(boolean demo) {}

    public record Invoke(Duration timeout, int maxBodyBytes, Duration defaultCacheTtl) {}

    public record Freshness(boolean enabled, Duration interval, int reviewWarningDays) {}

    public record Devin(String apiKey, String baseUrl, Integer maxAcuLimit) {
        public boolean configured() {
            return apiKey != null && !apiKey.isBlank();
        }
    }
}
