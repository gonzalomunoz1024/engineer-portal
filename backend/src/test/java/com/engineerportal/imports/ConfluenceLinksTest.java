package com.engineerportal.imports;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.engineerportal.imports.ConfluenceLinks.Call;
import com.engineerportal.imports.ConfluenceLinks.Doc;
import com.engineerportal.imports.ConfluenceLinks.Ref;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ConfluenceLinksTest {
    @Test
    void aCloudAddressGivesTheSiteThePageAndTheNewApiFirst() {
        Ref ref = ConfluenceLinks.parse(" https://acme.atlassian.net/wiki/spaces/PLAT/pages/123456/Guardrail+suites?focusedCommentId=9 ");
        assertThat(ref.origin()).isEqualTo("https://acme.atlassian.net");
        assertThat(ref.context()).isEqualTo("/wiki");
        assertThat(ref.pageId()).isEqualTo("123456");
        assertThat(ref.cloud()).isTrue();
        List<Call> calls = ConfluenceLinks.calls(ref);
        assertThat(calls.get(0).url()).isEqualTo("https://acme.atlassian.net/wiki/api/v2/pages/123456");
        assertThat(calls.get(0).params()).containsEntry("body-format", "export_view");
        assertThat(calls.get(1).url()).isEqualTo("https://acme.atlassian.net/wiki/rest/api/content/123456");
    }

    @Test
    void theEditAddressOfACloudPageWorksToo() {
        assertThat(ConfluenceLinks.parse("https://acme.atlassian.net/wiki/spaces/PLAT/pages/edit-v2/777").pageId()).isEqualTo("777");
    }

    @Test
    void aDataCenterAddressKeepsItsContextPathAndAsksTheContentApiFirst() {
        Ref ref = ConfluenceLinks.parse("https://wiki.corp.example:8443/confluence/pages/viewpage.action?spaceKey=OPS&pageId=98765");
        assertThat(ref.origin()).isEqualTo("https://wiki.corp.example:8443");
        assertThat(ref.context()).isEqualTo("/confluence");
        assertThat(ref.pageId()).isEqualTo("98765");
        assertThat(ref.cloud()).isFalse();
        Call first = ConfluenceLinks.calls(ref).get(0);
        assertThat(first.url()).isEqualTo("https://wiki.corp.example:8443/confluence/rest/api/content/98765");
        assertThat(first.params()).containsEntry("expand", "body.export_view");
    }

    @Test
    void anOlderAddressIsLookedUpBySpaceAndTitle() {
        Ref ref = ConfluenceLinks.parse("https://wiki.corp.example/display/OPS/On-call+rota%3A+who+to+page");
        assertThat(ref.pageId()).isNull();
        assertThat(ref.context()).isEmpty();
        assertThat(ref.spaceKey()).isEqualTo("OPS");
        assertThat(ref.title()).isEqualTo("On-call rota: who to page");
        Call only = ConfluenceLinks.calls(ref).get(0);
        assertThat(only.url()).isEqualTo("https://wiki.corp.example/rest/api/content");
        assertThat(only.params()).containsEntry("spaceKey", "OPS").containsEntry("title", "On-call rota: who to page");
    }

    @Test
    void whatIsNotAPageAddressIsRefusedInWordsAPersonCanActOn() {
        assertThatThrownBy(() -> ConfluenceLinks.parse("acme.atlassian.net/wiki/spaces/A/pages/1"))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("starting with https://");
        assertThatThrownBy(() -> ConfluenceLinks.parse("https://acme.atlassian.net/wiki/x/AbCdEf"))
                .hasMessageContaining("short link");
        assertThatThrownBy(() -> ConfluenceLinks.parse("https://acme.atlassian.net/wiki/spaces/PLAT/overview"))
                .hasMessageContaining("does not look like");
    }

    @Test
    void thePageIsReadFromEitherApiAndFromASearchByTitle() {
        Map<String, Object> v2 = Map.of("id", "1", "title", "Suites", "body", Map.of("export_view", Map.of("value", "<p>hi</p>")));
        assertThat(ConfluenceLinks.read(v2)).isEqualTo(new Doc("Suites", "<p>hi</p>"));
        Map<String, Object> onlyStorage = Map.of("title", "Suites", "body", Map.of("export_view", Map.of("value", ""), "storage", Map.of("value", "<p>raw</p>")));
        assertThat(ConfluenceLinks.read(onlyStorage).html()).isEqualTo("<p>raw</p>");
        assertThat(ConfluenceLinks.read(Map.of("results", List.of(v2))).title()).isEqualTo("Suites");
        assertThat(ConfluenceLinks.read(Map.of("results", List.of()))).isNull();
        assertThat(ConfluenceLinks.read("not json")).isNull();
    }
}
