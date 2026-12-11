package com.engineerportal.connections;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.connections.ApiReference.Field;
import com.engineerportal.connections.ApiReference.Op;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ApiReferenceTest {
    private static final Map<String, Object> DOC = Map.of(
            "openapi", "3.0.3",
            "info", Map.of("title", "Requests API", "version", "2.1", "description", "Ask for infrastructure."),
            "tags", List.of(Map.of("name", "Requests", "description", "Everything about a request.")),
            "paths", Map.of(
                    "/requests/{id}", Map.of(
                            "parameters", List.of(Map.of("name", "id", "in", "path", "required", true, "schema", Map.of("type", "string"))),
                            "get", Map.of(
                                    "tags", List.of("Requests"), "summary", "Read one request",
                                    "responses", Map.of(
                                            "200", Map.of("description", "The request.", "content", Map.of("application/json",
                                                    Map.of("schema", Map.of("$ref", "#/components/schemas/Request")))),
                                            "404", Map.of("description", "No such request."))),
                            "delete", Map.of("summary", "Cancel it", "deprecated", true, "responses", Map.of("204", Map.of("description", "Gone.")))),
                    "/requests", Map.of("post", Map.of(
                            "tags", List.of("Requests"), "summary", "Ask for a resource",
                            "requestBody", Map.of("required", true, "content", Map.of("application/json",
                                    Map.of("schema", Map.of("$ref", "#/components/schemas/NewRequest")))),
                            "responses", Map.of("201", Map.of("description", "Created."))))),
            "components", Map.of("schemas", Map.of(
                    "Request", Map.of("allOf", List.of(
                            Map.of("$ref", "#/components/schemas/NewRequest"),
                            Map.of("type", "object", "properties", Map.of(
                                    "status", Map.of("type", "string", "enum", List.of("pending", "done")),
                                    "steps", Map.of("type", "array", "items", Map.of("type", "object", "properties",
                                            Map.of("name", Map.of("type", "string", "example", "plan")))))))),
                    "NewRequest", Map.of("type", "object", "required", List.of("type"), "properties", Map.of(
                            "type", Map.of("type", "string", "description", "The resource type.", "example", "s3-bucket"),
                            "owner", Map.of("type", "object", "properties", Map.of("team", Map.of("type", "string"))))))));

    private static Op op(ApiReference ref, String id) {
        return ref.groups().stream().flatMap(g -> g.operations().stream()).filter(o -> o.id().equals(id)).findFirst().orElseThrow();
    }

    @Test
    void readsTheDocumentIntoGroupsInItsOwnOrder() {
        ApiReference ref = ApiReference.from(DOC);
        assertThat(ref.title()).isEqualTo("Requests API");
        assertThat(ref.version()).isEqualTo("2.1");
        assertThat(ref.groups()).extracting(ApiReference.Group::name).containsExactly("Requests", "Other");
        assertThat(ref.groups().get(0).description()).isEqualTo("Everything about a request.");
        assertThat(op(ref, "DELETE /requests/{id}").deprecated()).isTrue();
    }

    @Test
    void followsReferencesAndNamesNestedFieldsByTheirPath() {
        Op get = op(ApiReference.from(DOC), "GET /requests/{id}");
        assertThat(get.params()).extracting(Field::name).containsExactly("id");
        assertThat(get.params().get(0).required()).isTrue();
        List<Field> fields = get.responses().stream().filter(r -> r.status().equals("200")).findFirst().orElseThrow().fields();
        assertThat(fields).extracting(Field::name).contains("type", "owner.team", "status", "steps[].name");
        Field type = fields.stream().filter(f -> f.name().equals("type")).findFirst().orElseThrow();
        assertThat(type.required()).isTrue();
        assertThat(type.description()).isEqualTo("The resource type.");
        assertThat(type.example()).isEqualTo("s3-bucket");
    }

    @Test
    void aBodyComesWithAnExampleBuiltFromItsFields() {
        Op post = op(ApiReference.from(DOC), "POST /requests");
        assertThat(post.request().required()).isTrue();
        assertThat(post.request().contentType()).isEqualTo("application/json");
        assertThat(post.request().example()).isInstanceOf(Map.class);
        assertThat(((Map<?, ?>) post.request().example()).get("type")).isEqualTo("s3-bucket");
    }

    @Test
    void anythingThatIsNotADocumentGivesAnEmptyReference() {
        assertThat(ApiReference.from("nope").groups()).isEmpty();
        assertThat(ApiReference.from(Map.of("paths", "nope")).groups()).isEmpty();
    }
}
