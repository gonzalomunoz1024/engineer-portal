package com.engineerportal.assets;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import org.springframework.core.io.buffer.DataBufferUtils;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.multipart.FilePart;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1/assets")
public class AssetController {
    static final long MAX_BYTES = 8 * 1024 * 1024;
    static final Set<String> IMAGE_TYPES = Set.of("image/png", "image/jpeg", "image/gif", "image/webp");

    private final AssetRepository assets;

    public AssetController(AssetRepository assets) {
        this.assets = assets;
    }

    /** Upload an image. Answers with the URL to put in a page. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<Map<String, Object>> upload(@RequestPart("file") FilePart file) {
        MediaType type = file.headers().getContentType();
        String ct = type == null ? "" : type.getType() + "/" + type.getSubtype();
        if (!IMAGE_TYPES.contains(ct))
            return Mono.error(new IllegalArgumentException("Only PNG, JPEG, GIF or WebP images can be uploaded"));
        return DataBufferUtils.join(file.content(), (int) MAX_BYTES + 1)
                .onErrorMap(e -> new IllegalArgumentException("Images can be at most 8 MB"))
                .map(buf -> {
                    byte[] bytes = new byte[buf.readableByteCount()];
                    buf.read(bytes);
                    DataBufferUtils.release(buf);
                    return bytes;
                })
                .flatMap(bytes -> assets.save(new Asset(null, file.filename(), ct, bytes.length, bytes, Instant.now())))
                .map(a -> Map.of("id", a.id(), "url", "/v1/assets/" + a.id(), "name", a.name(), "size", a.size()));
    }

    @GetMapping("/{id}")
    public Mono<ResponseEntity<byte[]>> get(@PathVariable String id) {
        return assets.findById(id)
                .map(a -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(a.contentType()))
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                        .body(a.data()))
                .defaultIfEmpty(ResponseEntity.notFound().build());
    }
}
