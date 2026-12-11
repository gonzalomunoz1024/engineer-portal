package com.engineerportal.imports;

import com.engineerportal.config.PortalProperties;
import com.engineerportal.imports.ImportService.Imported;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

/** Bringing documents in: a Confluence page from its link, and the tables an API could keep current. */
@RestController
@RequestMapping("/v1/import")
public class ImportController {

    private final ImportService imports;
    private final PortalProperties props;

    public ImportController(ImportService imports, PortalProperties props) {
        this.imports = imports;
        this.props = props;
    }

    public record LinkRequest(String url) {}

    public record TableRequest(List<String> columns, List<List<String>> rows) {}

    public record Column(String field, String label) {}

    /**
     * How to make a typed table live: the request to run, where the list is in the answer, and
     * which field fills each column.
     */
    public record Suggestion(String connectionId, String connectionName, String method, String path, String summary,
                             String transform, List<Column> columns, List<String> unmatched, int shared) {}

    /** With the demo content loaded, the address of a sample wiki page to try the import on. */
    @GetMapping
    public Map<String, Object> info() {
        Map<String, Object> out = new LinkedHashMap<>();
        if (props.seed() != null && props.seed().demo())
            out.put("sampleLink", props.publicUrl().replaceAll("/+$", "") + "/mock/wiki/spaces/PLAT/pages/4242/Guardrail+suites+and+who+owns+them");
        return out;
    }

    @PostMapping("/confluence")
    public Mono<Imported> confluence(@RequestBody LinkRequest req) {
        return Mono.defer(() -> imports.confluence(req.url()));
    }

    /** 200 with the suggestion, or 204 when no API holds this table. */
    @PostMapping("/match")
    public Mono<ResponseEntity<Suggestion>> match(@RequestBody TableRequest req) {
        if (req.columns() == null || req.rows() == null) return Mono.just(ResponseEntity.noContent().build());
        return imports.match(req.columns(), req.rows()).map(found -> found
                .map(m -> ResponseEntity.ok(new Suggestion(m.api().connectionId(), m.api().connectionName(), m.api().method(),
                        m.api().path(), m.api().summary(), m.api().listPath().isEmpty() ? null : m.api().listPath(),
                        m.columns().stream().map(c -> new Column(c.field(), c.label())).toList(), m.unmatched(), m.shared())))
                .orElseGet(() -> ResponseEntity.noContent().build()));
    }
}
