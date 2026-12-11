package com.engineerportal.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.engineerportal.content.ContentDtos.SaveShared;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class SharedBlockRulesTest {
    private static Block words(String type, String markdown) {
        return new Block("b1", type, null, markdown, null, null, null);
    }

    @Test
    void aSharedBlockHoldsWordsAndIsNamedAfterThem() {
        SharedBlock s = SharedBlockService.checked(null, new SaveShared(null, words("callout", "**Still stuck?** Ask in #platform-help.")));
        assertThat(s.name()).isEqualTo("Still stuck? Ask in #platform-help.");
        assertThat(s.block().type()).isEqualTo("callout");
        assertThat(SharedBlockService.nameFrom(words("prose", ""))).isEqualTo("Shared block");
        String longName = SharedBlockService.nameFrom(words("prose", "word ".repeat(40)));
        assertThat(longName).endsWith("…").hasSizeLessThanOrEqualTo(49);
    }

    @Test
    void aLiveRequestOrAnotherSharedBlockIsRefused() {
        Block live = new Block("b1", "table", null, null, new QuerySpec("demo", "GET", "/x", null, null, null, null), null, null);
        assertThatThrownBy(() -> SharedBlockService.checked(null, new SaveShared(null, live))).hasMessageContaining("words, not a live request");
        Block nested = new Block("b1", "shared", null, null, null, null, Map.of("sharedId", "x"));
        assertThatThrownBy(() -> SharedBlockService.checked(null, new SaveShared(null, nested))).hasMessageContaining("another shared block");
        assertThatThrownBy(() -> SharedBlockService.checked(null, null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aChangeKeepsTheNameUnlessANewOneIsGiven() {
        SharedBlock old = new SharedBlock("s1", "Contact", words("prose", "Old words"), null);
        assertThat(SharedBlockService.checked(old, new SaveShared(null, words("prose", "New words"))).name()).isEqualTo("Contact");
        assertThat(SharedBlockService.checked(old, new SaveShared(" Who to ask ", words("prose", "New words"))).name()).isEqualTo("Who to ask");
        assertThat(SharedBlockService.checked(old, new SaveShared(null, words("prose", "New words"))).id()).isEqualTo("s1");
    }

    @Test
    void aPageUsesASharedBlockAsABlockOrByIdInsideItsHtml() {
        PageContent c = new PageContent("T", null, List.of(), List.of(
                new Block("a", "shared", null, null, null, null, Map.of("sharedId", "still-stuck")),
                new Block("b", "html", null, "<p>x</p><div data-portal-shared=\"contacts\"></div><div data-portal-shared='still-stuck'></div>", null, null, null),
                words("prose", "data-portal-shared=\"not-html\"")));
        assertThat(SharedBlockService.ids(c)).containsExactly("still-stuck", "contacts");
        assertThat(SharedBlockService.ids(null)).isEmpty();
    }
}
