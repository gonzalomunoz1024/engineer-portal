package com.engineerportal.glossary;

import com.engineerportal.common.NotFoundException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@Service
public class GlossaryService {

    static final int MAX_TERM = 60;
    static final int MAX_MEANING = 400;

    private final TermRepository terms;

    public GlossaryService(TermRepository terms) {
        this.terms = terms;
    }

    /** Every term in A to Z order. With {@code q}, only the terms whose name, alias or meaning holds it. */
    public Flux<Term> all(String q) {
        String needle = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        return terms.findAll()
                .filter(t -> needle.isEmpty() || matches(t, needle))
                .sort(Comparator.comparing((Term t) -> t.term().toLowerCase(Locale.ROOT)));
    }

    public Mono<Term> save(String id, Term t) {
        Mono<Term> old = id == null ? Mono.just(t) : terms.findById(id)
                .switchIfEmpty(Mono.error(new NotFoundException("Term", id)));
        return old.then(terms.findAll().collectList())
                .map(all -> checked(id, t, all))
                .flatMap(terms::save);
    }

    public Mono<Void> delete(String id) {
        return terms.deleteById(id);
    }

    /** @param needle what was typed, already in lower case */
    static boolean matches(Term t, String needle) {
        if (t.term().toLowerCase(Locale.ROOT).contains(needle)) return true;
        if (t.meaning() != null && t.meaning().toLowerCase(Locale.ROOT).contains(needle)) return true;
        return t.aliases().stream().anyMatch(a -> a.toLowerCase(Locale.ROOT).contains(needle));
    }

    /**
     * The term as it will be stored. A word may be in the glossary once: two meanings for one word
     * would leave a reader guessing which one a page means.
     */
    static Term checked(String id, Term t, List<Term> all) {
        String name = t.term() == null ? "" : t.term().trim().replaceAll("\\s+", " ");
        String meaning = t.meaning() == null ? "" : t.meaning().trim();
        if (name.isEmpty()) throw new IllegalArgumentException("Type the word or phrase to explain");
        if (name.length() > MAX_TERM) throw new IllegalArgumentException("Keep the term under " + MAX_TERM + " characters");
        if (meaning.isEmpty()) throw new IllegalArgumentException("Say what " + name + " means");
        if (meaning.length() > MAX_MEANING)
            throw new IllegalArgumentException("Keep the meaning to a sentence or two (" + MAX_MEANING + " characters). Link to a page for the rest.");
        List<String> aliases = new ArrayList<>();
        for (String a : t.aliases()) {
            String alias = a == null ? "" : a.trim().replaceAll("\\s+", " ");
            if (!alias.isEmpty() && !alias.equalsIgnoreCase(name) && aliases.stream().noneMatch(alias::equalsIgnoreCase))
                aliases.add(alias);
        }
        List<String> mine = new ArrayList<>(aliases);
        mine.add(name);
        for (Term other : all) {
            if (other.id() != null && other.id().equals(id)) continue;
            List<String> theirs = new ArrayList<>(other.aliases());
            theirs.add(other.term());
            for (String word : mine)
                if (theirs.stream().anyMatch(word::equalsIgnoreCase))
                    throw new IllegalArgumentException("\"" + word + "\" is already in the glossary, under " + other.term());
        }
        String link = t.link() == null || t.link().isBlank() ? null : t.link().trim();
        if (link != null && !link.startsWith("/") && !link.matches("(?i)https?://.+"))
            throw new IllegalArgumentException("The link is a portal address like /s/product/page, or a full https address");
        return new Term(id, name, aliases, meaning, link, Instant.now());
    }
}
