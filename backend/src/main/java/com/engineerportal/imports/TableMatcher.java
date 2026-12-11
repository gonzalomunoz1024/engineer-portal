package com.engineerportal.imports;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Notices when a table someone typed (or brought in from an old document) is really a copy of
 * something an API already returns. The match needs two kinds of evidence: column names that
 * line up with the API's fields, and cell values the API also holds. Names alone are not enough:
 * half of all tables have a "Name" and a "Status" column.
 */
public final class TableMatcher {

    private TableMatcher() {}

    /**
     * One list an API returns.
     *
     * @param listPath where the list sits in the response; empty when the response is the list
     * @param fields   each field of an item, with the values seen in a sample
     */
    public record Candidate(String connectionId, String connectionName, String method, String path, String summary,
                            String listPath, Map<String, List<String>> fields) {}

    public record ColumnMatch(String label, String field) {}

    /**
     * @param columns   the table's columns that the API can fill, in the table's order
     * @param unmatched columns the API has nothing for
     * @param shared    how many of the table's values the API also holds
     */
    public record Match(Candidate api, List<ColumnMatch> columns, List<String> unmatched, int shared, double score) {}

    private record Pair(int column, String field, double score, int shared) {}

    public static Optional<Match> best(List<String> headers, List<List<String>> rows, List<Candidate> candidates) {
        if (headers == null || headers.size() < 2 || rows == null || rows.isEmpty()) return Optional.empty();
        return candidates.stream()
                .map(c -> match(headers, rows, c))
                .flatMap(Optional::stream)
                .max(Comparator.comparingDouble(Match::score));
    }

    static Optional<Match> match(List<String> headers, List<List<String>> rows, Candidate api) {
        List<Pair> pairs = new ArrayList<>();
        for (int i = 0; i < headers.size(); i++) {
            Set<String> cells = columnValues(rows, i);
            for (Map.Entry<String, List<String>> f : api.fields().entrySet()) {
                double name = nameScore(headers.get(i), f.getKey());
                int shared = sharedValues(cells, f.getValue());
                double value = cells.isEmpty() ? 0 : (double) shared / cells.size();
                // values that agree are the stronger sign; a name that agrees is enough for one column
                double score = Math.max(name, value >= 0.34 ? 0.5 + value / 2 : 0) + (name > 0 && shared > 0 ? 0.25 : 0);
                // between two fields that both fit (an id and a display name), take the one written the same way
                if (score >= 0.6) pairs.add(new Pair(i, f.getKey(), score + 0.1 * sameSpelling(rows, i, f.getValue()), shared));
            }
        }
        pairs.sort(Comparator.comparingDouble(Pair::score).reversed());
        String[] chosen = new String[headers.size()];
        Set<String> used = new LinkedHashSet<>();
        int shared = 0;
        for (Pair p : pairs) {
            if (chosen[p.column()] != null || used.contains(p.field())) continue;
            chosen[p.column()] = p.field();
            used.add(p.field());
            shared += p.shared();
        }
        List<ColumnMatch> columns = new ArrayList<>();
        List<String> unmatched = new ArrayList<>();
        for (int i = 0; i < headers.size(); i++) {
            if (chosen[i] == null) unmatched.add(headers.get(i));
            else columns.add(new ColumnMatch(headers.get(i), chosen[i]));
        }
        // most of the table must come from the API, and the two must hold some of the same things
        int enoughShared = rows.size() <= 2 ? 1 : 2;
        if (columns.size() < 2 || columns.size() * 2 < headers.size() || shared < enoughShared) return Optional.empty();
        double score = (double) columns.size() / headers.size() + Math.min(1.0, shared / (double) Math.max(1, rows.size()));
        return Optional.of(new Match(api, columns, unmatched, shared, score));
    }

    /** 1 when the two names say the same thing, 0.6 when one is the other with a word added. */
    static double nameScore(String header, String field) {
        List<String> a = words(header), b = words(field);
        if (a.isEmpty() || b.isEmpty()) return 0;
        if (a.equals(b)) return 1;
        if (String.join("", a).equals(String.join("", b))) return 1;
        return b.containsAll(a) || a.containsAll(b) ? 0.6 : 0;
    }

    /** "guardrailCount", "Guardrail count" and "guardrail_counts" all become [guardrail, count]. */
    static List<String> words(String name) {
        List<String> out = new ArrayList<>();
        if (name == null) return out;
        String spaced = name.replaceAll("([a-z0-9])([A-Z])", "$1 $2").toLowerCase(Locale.ROOT);
        for (String w : spaced.split("[^a-z0-9]+")) {
            if (w.isEmpty()) continue;
            out.add(w.length() > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.substring(0, w.length() - 1) : w);
        }
        return out;
    }

    private static Set<String> columnValues(List<List<String>> rows, int column) {
        Set<String> out = new LinkedHashSet<>();
        for (List<String> row : rows) {
            if (row == null || column >= row.size()) continue;
            String v = key(row.get(column));
            if (meaningful(v)) out.add(v);
        }
        return out;
    }

    private static int sharedValues(Set<String> cells, List<String> sample) {
        if (cells.isEmpty() || sample == null) return 0;
        Set<String> have = new LinkedHashSet<>();
        for (String s : sample) have.add(key(s));
        int n = 0;
        for (String c : cells) if (have.contains(c)) n++;
        return n;
    }

    /** The share of a column's cells that appear in the sample exactly as typed. */
    private static double sameSpelling(List<List<String>> rows, int column, List<String> sample) {
        if (sample == null || sample.isEmpty()) return 0;
        Set<String> have = Set.copyOf(sample);
        int cells = 0, same = 0;
        for (List<String> row : rows) {
            if (row == null || column >= row.size() || row.get(column) == null || row.get(column).isBlank()) continue;
            cells++;
            if (have.contains(row.get(column).trim())) same++;
        }
        return cells == 0 ? 0 : (double) same / cells;
    }

    /** Numbers, yes/no and one-letter values agree by accident, so they prove nothing. */
    private static boolean meaningful(String v) {
        return v.length() >= 2 && !v.matches("\\d+") && !Set.of("yes", "no", "true", "false", "none", "na").contains(v);
    }

    /** A value with its formatting taken off: "**Data protection**" and "data-protection" are the same. */
    static String key(String value) {
        if (value == null) return "";
        String s = value.replaceAll("\\[([^\\]]*)]\\([^)]*\\)", "$1");
        return s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", "");
    }
}
