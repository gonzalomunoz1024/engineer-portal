package com.engineerportal.invoke;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Which environment variables a connection may name as its secret. A connection can point at any
 * URL, so letting it name any variable would let someone send the portal's own credentials (its
 * database URI, its Devin key) to a server they control. Only plain environment-variable names are
 * accepted, and never the portal's own settings.
 */
public final class Secrets {

    private static final Pattern ENV_NAME = Pattern.compile("[A-Z][A-Z0-9_]{1,63}");
    private static final Set<String> OWN = Set.of("DEVIN_API_KEY", "DEVIN_API_URL", "DEVIN_ORG_ID", "DEVIN_MAX_ACU",
            "MONGODB_URI", "MONGODB_DATABASE", "PATH", "HOME", "USER", "PWD", "SHELL");
    private static final String[] OWN_PREFIXES = {"PORTAL_", "SPRING_", "JAVA_", "SERVER_", "MANAGEMENT_", "LOGGING_"};

    private Secrets() {}

    /** Null when the name is fine, else a sentence that says why not. */
    public static String problem(String name) {
        if (name == null || name.isBlank()) return null;
        String n = name.trim();
        if (!ENV_NAME.matcher(n).matches())
            return "The secret must be the name of an environment variable, such as PLATFORM_API_TOKEN";
        String upper = n.toUpperCase(Locale.ROOT);
        if (OWN.contains(upper)) return n + " belongs to the portal itself and cannot be used as an API secret";
        for (String p : OWN_PREFIXES)
            if (upper.startsWith(p)) return n + " belongs to the portal itself and cannot be used as an API secret";
        return null;
    }

    public static boolean allowed(String name) {
        return name != null && !name.isBlank() && problem(name) == null;
    }
}
