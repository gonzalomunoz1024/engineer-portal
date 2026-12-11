package com.engineerportal.demo;

import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * A stand-in for a team's old wiki, so "bring a document in from its link" can be demoed with
 * nothing else running. It answers the two page calls Confluence has (the Cloud v2 API and the
 * Data Center content API) with one page, in the HTML Confluence's export view produces, and
 * serves the page's attached picture. Like the demo API, it is just something a connection
 * reaches: nothing in the portal knows it is here.
 *
 * <p>The page's table is a hand-kept copy of what GET /mock/suites returns, and it has fallen
 * behind: one count is wrong and the newest suite is missing. That is the point of the demo.
 */
@RestController
@RequestMapping("/mock/wiki")
public class DemoWikiController {

    static final String PAGE_ID = "4242";
    static final String TITLE = "Guardrail suites and who owns them";

    static final String BODY = """
            <p>Every infrastructure request is checked against one or more <strong>guardrail suites</strong> before anything is created. This page lists the suites we run today and explains how to ask for a new one.</p>
            <div class="confluence-information-macro confluence-information-macro-information"><span class="aui-icon aui-icon-small aui-iconfont-info confluence-information-macro-icon"></span><div class="confluence-information-macro-body"><p>This table is updated by hand after each release. Ask the guardrails team if something looks out of date.</p></div></div>
            <h2 id="Guardrailsuites-Suiteswerun">Suites we run</h2>
            <div class="table-wrap"><table class="confluenceTable"><colgroup><col/><col/><col/><col/></colgroup><tbody>
            <tr><th class="confluenceTh">Suite</th><th class="confluenceTh">Applies to</th><th class="confluenceTh">Guardrails</th><th class="confluenceTh">Owner</th></tr>
            <tr><td class="confluenceTd">Baseline</td><td class="confluenceTd">Every resource, every environment</td><td class="confluenceTd">4</td><td class="confluenceTd">guardrail-authors</td></tr>
            <tr><td class="confluenceTd">PCI</td><td class="confluenceTd">Card data environments</td><td class="confluenceTd">4</td><td class="confluenceTd">guardrail-authors</td></tr>
            <tr><td class="confluenceTd">Data protection</td><td class="confluenceTd">Stores holding customer data</td><td class="confluenceTd">3</td><td class="confluenceTd">guardrail-authors</td></tr>
            </tbody></table></div>
            <h2 id="Guardrailsuites-Howarequestischecked">How a request is checked</h2>
            <ol><li>You send a request for a resource type.</li><li>The platform picks the suites for that type and environment.</li><li>Every guardrail in those suites runs against the request.</li><li>If one fails, the request is dropped and you are told <em>which</em> guardrail and why.</li></ol>
            <p><span class="confluence-embedded-file-wrapper"><img class="confluence-embedded-image" src="/mock/wiki/download/attachments/4242/request-check-flow.png?version=1&amp;api=v2" alt="How a request is checked" data-linked-resource-default-alias="request-check-flow.png"/></span></p>
            <h2 id="Guardrailsuites-Askforanewsuite">Ask for a new suite</h2>
            <p>Suites are owned by the guardrails team. To ask for one, describe what it should apply to and which guardrails it needs:</p>
            <div class="code panel pdl" style="border-width: 1px;"><div class="codeContent panelContent pdl"><pre class="syntaxhighlighter-pre" data-syntaxhighlighter-params="brush: yaml; gutter: false; theme: Confluence" data-theme="Confluence">suite: payments-edge
            applies_to: anything in the payments network zone
            guardrails:
              - public-ingress-blocked
              - tls-1-2-minimum</pre></div></div>
            <div class="confluence-information-macro confluence-information-macro-warning"><span class="aui-icon aui-icon-small aui-iconfont-error confluence-information-macro-icon"></span><div class="confluence-information-macro-body"><p>Do not copy the PCI suite to make a new one. Its guardrails are reviewed by audit and change on their own schedule.</p></div></div>
            <p>Page status: <span class="status-macro aui-lozenge aui-lozenge-success">CURRENT</span></p>
            """;

    /** Confluence Cloud, v2: GET /wiki/api/v2/pages/{id}?body-format=export_view */
    @GetMapping("/api/v2/pages/{id}")
    public ResponseEntity<Map<String, Object>> v2(@PathVariable String id) {
        if (!PAGE_ID.equals(id)) return ResponseEntity.notFound().build();
        Map<String, Object> page = new LinkedHashMap<>();
        page.put("id", PAGE_ID);
        page.put("status", "current");
        page.put("title", TITLE);
        page.put("spaceId", "98310");
        page.put("body", Map.of("export_view", Map.of("representation", "export_view", "value", BODY)));
        page.put("_links", Map.of("webui", "/spaces/PLAT/pages/4242/Guardrail+suites+and+who+owns+them"));
        return ResponseEntity.ok(page);
    }

    /** Confluence Data Center: GET /rest/api/content/{id}?expand=body.export_view */
    @GetMapping("/rest/api/content/{id}")
    public ResponseEntity<Map<String, Object>> v1(@PathVariable String id) {
        if (!PAGE_ID.equals(id)) return ResponseEntity.notFound().build();
        Map<String, Object> page = new LinkedHashMap<>();
        page.put("id", PAGE_ID);
        page.put("type", "page");
        page.put("status", "current");
        page.put("title", TITLE);
        page.put("body", Map.of("export_view", Map.of("representation", "export_view", "value", BODY)));
        return ResponseEntity.ok(page);
    }

    @GetMapping("/download/attachments/{id}/{file}")
    public ResponseEntity<byte[]> attachment(@PathVariable String id, @PathVariable String file) throws IOException {
        if (!PAGE_ID.equals(id) || !"request-check-flow.png".equals(file)) return ResponseEntity.notFound().build();
        try (InputStream in = new ClassPathResource("seed/wiki/request-check-flow.png").getInputStream()) {
            return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(in.readAllBytes());
        }
    }

    /** The page as a person sees it in the old wiki, so the link someone pastes opens something real. */
    @GetMapping(value = "/spaces/{space}/pages/{id}/{slug}", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> view(@PathVariable String space, @PathVariable String id, @PathVariable String slug) {
        if (!PAGE_ID.equals(id)) return ResponseEntity.notFound().build();
        String css = String.join("", List.of(
                "body{margin:0;font:15px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#172b4d;background:#fff}",
                "header{background:#f4f5f7;border-bottom:1px solid #dfe1e6;padding:10px 24px;font-size:13px;color:#5e6c84}",
                "main{max-width:820px;margin:0 auto;padding:32px 24px 80px}h1{font-size:28px;margin:0 0 4px}",
                ".meta{color:#6b778c;font-size:12px;margin-bottom:24px}h2{font-size:20px;margin-top:32px}",
                "table{border-collapse:collapse}th,td{border:1px solid #c1c7d0;padding:7px 10px;text-align:left}th{background:#f4f5f7}",
                "img{max-width:100%}.emoticon{width:16px;height:16px;vertical-align:text-bottom}",
                "pre{background:#f4f5f7;border:1px solid #dfe1e6;border-radius:3px;padding:12px;overflow:auto}",
                ".confluence-information-macro{border-radius:3px;padding:10px 14px;margin:14px 0;background:#deebff}",
                ".confluence-information-macro-warning{background:#fffae6}.confluence-information-macro p{margin:0}",
                ".aui-lozenge{background:#e3fcef;color:#006644;border-radius:3px;font-size:11px;font-weight:700;padding:2px 5px}"));
        String html = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + TITLE
                + " - Platform - Demo wiki</title><style>" + css + "</style></head><body>"
                + "<header>Demo wiki (stands in for Confluence) &nbsp;/&nbsp; Platform &nbsp;/&nbsp; Guardrails</header>"
                + "<main><h1>" + TITLE + "</h1><div class=\"meta\">Created by the guardrails team. Last updated in March.</div>"
                + BODY + "</main></body></html>";
        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(html);
    }
}
