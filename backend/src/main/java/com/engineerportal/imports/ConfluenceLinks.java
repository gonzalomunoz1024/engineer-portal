package com.engineerportal.imports;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads a Confluence page address the way a person copies it from the browser, and says which
 * REST calls answer with that page. Cloud and Data Center use different addresses and different
 * APIs; both are covered so the person never has to know which one they have.
 */
public final class ConfluenceLinks {

    private ConfluenceLinks() {}

    /**
     * @param origin  scheme and host, such as https://acme.atlassian.net
     * @param context what sits between the host and Confluence's own paths: /wiki on Cloud, often
     *                empty or /confluence on Data Center
     * @param pageId  the page's id, when the address carries one
     * @param spaceKey and {@code title}: the older address form, /display/KEY/Page+title
     */
    public record Ref(String origin, String context, String pageId, String spaceKey, String title) {
        public boolean cloud() {
            return URI.create(origin).getHost().toLowerCase(Locale.ROOT).endsWith(".atlassian.net");
        }
    }

    /** One REST call that may answer with the page: an absolute URL and its query parameters. */
    public record Call(String url, Map<String, String> params) {}

    private static final Pattern SPACE_PAGE = Pattern.compile("^(.*?)/spaces/([^/]+)/pages/(?:edit(?:-v2)?/)?(\\d+)(?:/.*)?$");
    private static final Pattern VIEW_PAGE = Pattern.compile("^(.*?)/pages/(?:viewpage|editpage)\\.action$");
    private static final Pattern DISPLAY = Pattern.compile("^(.*?)/display/([^/]+)/([^/]+)/?$");
    private static final Pattern SHORT = Pattern.compile("^(.*?)/x/[^/]+/?$");
    private static final Pattern PAGE_ID = Pattern.compile("(?:^|&)pageId=(\\d+)(?:&|$)");

    public static Ref parse(String link) {
        String s = link == null ? "" : link.trim();
        URI u;
        try {
            u = URI.create(s);
        } catch (IllegalArgumentException e) {
            u = null;
        }
        if (u == null || u.getHost() == null || u.getScheme() == null || !u.getScheme().matches("(?i)https?"))
            throw new IllegalArgumentException("Paste the page's full address, starting with https://");
        String origin = u.getScheme().toLowerCase(Locale.ROOT) + "://" + u.getHost().toLowerCase(Locale.ROOT)
                + (u.getPort() > 0 ? ":" + u.getPort() : "");
        String path = u.getRawPath() == null ? "" : u.getRawPath();
        String query = u.getRawQuery() == null ? "" : u.getRawQuery();

        Matcher m = SPACE_PAGE.matcher(path);
        if (m.matches()) return new Ref(origin, m.group(1), m.group(3), decode(m.group(2)), null);
        m = VIEW_PAGE.matcher(path);
        Matcher id = PAGE_ID.matcher(query);
        if (m.matches() && id.find()) return new Ref(origin, m.group(1), id.group(1), null, null);
        m = DISPLAY.matcher(path);
        if (m.matches()) return new Ref(origin, m.group(1), null, decode(m.group(2)), decode(m.group(3)));
        if (SHORT.matcher(path).matches())
            throw new IllegalArgumentException("That is a short link. Open the page and copy the address from the browser's address bar.");
        throw new IllegalArgumentException("That does not look like the address of a Confluence page.");
    }

    /**
     * The calls to try, most likely first. Cloud answers the v2 API; Data Center answers the older
     * content API. Asking for {@code export_view} gets the page as plain HTML with macros rendered.
     */
    public static List<Call> calls(Ref ref) {
        String base = ref.origin() + ref.context();
        List<Call> out = new ArrayList<>();
        if (ref.pageId() == null) {
            Map<String, String> q = new LinkedHashMap<>();
            q.put("spaceKey", ref.spaceKey());
            q.put("title", ref.title());
            q.put("expand", "body.export_view");
            out.add(new Call(base + "/rest/api/content", q));
            return out;
        }
        Call v2 = new Call(base + "/api/v2/pages/" + ref.pageId(), Map.of("body-format", "export_view"));
        Call v1 = new Call(base + "/rest/api/content/" + ref.pageId(), Map.of("expand", "body.export_view"));
        out.add(ref.cloud() ? v2 : v1);
        out.add(ref.cloud() ? v1 : v2);
        return out;
    }

    /** What a page answer holds. {@code html} is null when the answer carries no readable body. */
    public record Doc(String title, String html) {}

    /** Reads the title and HTML out of either API's answer, or the first hit of a search by title. */
    public static Doc read(Object body) {
        if (!(body instanceof Map<?, ?> map)) return null;
        if (map.get("results") instanceof List<?> results) {
            if (results.isEmpty()) return null;
            return read(results.get(0));
        }
        String html = null;
        if (map.get("body") instanceof Map<?, ?> b) {
            for (String format : List.of("export_view", "view", "styled_view", "storage")) {
                if (b.get(format) instanceof Map<?, ?> f && f.get("value") instanceof String v && !v.isBlank()) {
                    html = v;
                    break;
                }
            }
        }
        Object title = map.get("title");
        if (title == null && html == null) return null;
        return new Doc(title == null ? null : String.valueOf(title), html);
    }

    private static String decode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }
}
