package com.cloudvault.storage.controller;

import com.cloudvault.storage.service.LocalStorageService;
import com.cloudvault.storage.service.StorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.InputStream;

@RestController
@RequestMapping("/api/v1/storage/local-file")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Local Storage Endpoints", description = "Endpoints used when storage provider is set to local filesystem")
public class LocalStorageController {

    private final StorageService storageService;

    @PutMapping("/upload")
    @Operation(summary = "Direct upload for local storage mode")
    public ResponseEntity<Void> uploadFile(
            @RequestParam("key") String key,
            @RequestHeader(value = "Content-Type", defaultValue = "application/octet-stream") String contentType,
            HttpServletRequest request) {
        try {
            byte[] data = request.getInputStream().readAllBytes();
            storageService.putObject(key, data, contentType);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            log.error("Failed to store local upload: {}", e.getMessage());
            return ResponseEntity.internalServerError().build();
        }
    }

    @PutMapping("/part")
    @Operation(summary = "Upload part for local multipart upload")
    public ResponseEntity<Void> uploadPart(
            @RequestParam("uploadId") String uploadId,
            @RequestParam("partNumber") int partNumber,
            HttpServletRequest request) {
        if (storageService instanceof LocalStorageService local) {
            try {
                local.putPart(uploadId, partNumber, request.getInputStream());
                return ResponseEntity.ok().header("ETag", "\"part-" + partNumber + "\"").build();
            } catch (Exception e) {
                log.error("Failed to store local part: {}", e.getMessage());
                return ResponseEntity.internalServerError().build();
            }
        }
        return ResponseEntity.badRequest().build();
    }

    @GetMapping("/download")
    @Operation(summary = "Download or preview file for local storage mode")
    public ResponseEntity<Resource> downloadFile(
            @RequestParam("key") String key,
            @RequestParam(value = "filename", required = false) String filename,
            @RequestParam(value = "inline", defaultValue = "false") boolean inline) {
        try {
            var metadata = storageService.getObjectMetadata(key);
            InputStream stream = storageService.getObjectInputStream(key);
            String name = (filename != null ? filename : "file").replace("\"", "");
            String disposition = (inline ? "inline" : "attachment") + "; filename=\"" + name + "\"";

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                    .contentType(MediaType.parseMediaType(metadata.getContentType()))
                    .contentLength(metadata.getContentLength())
                    .body(new InputStreamResource(stream));
        } catch (Exception e) {
            log.error("Failed to download local file: {}", e.getMessage());
            return ResponseEntity.notFound().build();
        }
    }
}
