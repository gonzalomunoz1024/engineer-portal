package com.engineerportal.content;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Search the way people type: every word must match somewhere, word order does not matter, a match
 * in the title beats one in the body, and one wrong letter in a longer word still finds the page.
 * Pure functions, so the ranking is easy to test.
 */
final class Search {

    private Search() {}

    /** The words of a query, lower case, without punctuation. */
    static List<String> terms(String q) {
        List<String> out = new ArrayList<>();
        if (q == null) return out;
        for (String t : q.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) if (!t.isEmpty()) out.add(t);
        return out;
    }

    /**
     * How well a document answers the query; 0 means it does not. Each term scores where it matches
     * best: title 10 (12 at the start of a word), summary 5, labels (product, section, owner) 3, body 1.
     */
    static int score(List<String> terms, String title, String summary, String labels, String body) {
        if (terms.isEmpty()) return 0;
        String t = lower(title), s = lower(summary), l = lower(labels), b = lower(body);
        int total = 0;
        for (String term : terms) {
            int best = 0;
            if (t.contains(term)) best = startsWord(t, term) ? 12 : 10;
            else if (nearWord(t, term)) best = 8;
            else if (s.contains(term)) best = 5;
            else if (l.contains(term)) best = 3;
            else if (b.contains(term)) best = 1;
            else if (nearWord(s, term)) best = 1;
            if (best == 0) return 0;
            total += best;
        }
        // the whole phrase, in order, in the title: the page is probably about exactly this
        if (terms.size() > 1 && t.contains(String.join(" ", terms))) total += 6;
        return total;
    }

    /** A short piece of the body around the first matching term, for results that matched in the text. */
    static String snippet(List<String> terms, String body) {
        if (body == null || body.isBlank()) return null;
        String plain = plain(body);
        String low = plain.toLowerCase(Locale.ROOT);
        int at = -1;
        for (String term : terms) {
            int i = low.indexOf(term);
            if (i >= 0 && (at < 0 || i < at)) at = i;
        }
        if (at < 0) return null;
        int from = Math.max(0, at - 40);
        int to = Math.min(plain.length(), at + 80);
        while (from > 0 && plain.charAt(from - 1) != ' ') from--;
        while (to < plain.length() && plain.charAt(to) != ' ') to++;
        return (from > 0 ? "…" : "") + plain.substring(from, to).trim() + (to < plain.length() ? "…" : "");
    }

    /** Markdown and template marks removed, so a snippet reads as a sentence. */
    static String plain(String md) {
        return md.replaceAll("!\\[[^\\]]*]\\([^)]*\\)", " ")
                .replaceAll("\\[([^\\]]*)]\\([^)]*\\)", "$1")
                .replaceAll("\\{\\{[^}]*}}", " ")
                .replaceAll("[#*_`>|]+", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static String lower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT);
    }

    private static boolean startsWord(String text, String term) {
        int i = text.indexOf(term);
        while (i >= 0) {
            if (i == 0 || !Character.isLetterOrDigit(text.charAt(i - 1))) return true;
            i = text.indexOf(term, i + 1);
        }
        return false;
    }

    /** One typo away from a word in the text. Only for terms of five letters or more, to avoid noise. */
    private static boolean nearWord(String text, String term) {
        if (term.length() < 5 || text.isEmpty()) return false;
        for (String word : text.split("[^\\p{L}\\p{N}]+")) {
            if (Math.abs(word.length() - term.length()) > 1) continue;
            if (withinOneEdit(word, term)) return true;
        }
        return false;
    }

    static boolean withinOneEdit(String a, String b) {
        if (a.equals(b)) return true;
        int la = a.length(), lb = b.length();
        if (Math.abs(la - lb) > 1) return false;
        int i = 0, j = 0, edits = 0;
        while (i < la && j < lb) {
            if (a.charAt(i) == b.charAt(j)) {
                i++;
                j++;
                continue;
            }
            if (++edits > 1) return false;
            if (la > lb) i++;
            else if (lb > la) j++;
            else {
                i++;
                j++;
            }
        }
        return edits + (la - i) + (lb - j) <= 1;
    }
}
