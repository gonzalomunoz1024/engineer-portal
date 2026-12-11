package com.engineerportal.content;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Tags are plain lower-case words a page carries, so pages about the same thing can be found together
 * whichever product they live in.
 */
public final class Tags {
    private Tags() {}

    static final int MAX_PER_PAGE = 10;
    static final int MAX_LENGTH = 32;

    /** One tag as it is stored: trimmed, lower case, no leading #, single spaces. Null when nothing is left. */
    public static String one(String raw) {
        if (raw == null) return null;
        String t = raw.trim().replaceFirst("^#+", "").replaceAll("[,\\s]+", " ").trim().toLowerCase(Locale.ROOT);
        if (t.isEmpty()) return null;
        return t.length() > MAX_LENGTH ? t.substring(0, MAX_LENGTH).trim() : t;
    }

    /** A page's tags, cleaned, in the order given, without repeats. */
    public static List<String> clean(List<String> raw) {
        List<String> out = new ArrayList<>();
        if (raw == null) return out;
        for (String r : raw) {
            String t = one(r);
            if (t != null && !out.contains(t) && out.size() < MAX_PER_PAGE) out.add(t);
        }
        return out;
    }
}
