package com.moodgo.media.controller;

import com.moodgo.common.ApiResponse;
import com.moodgo.media.dto.LoadedMedia;
import com.moodgo.media.dto.MediaUploadResponse;
import com.moodgo.media.service.StorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
@Tag(name = "Media", description = "Secure image upload & public media delivery via MinIO (D19)")
public class MediaController {

    private final StorageService storageService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('USER','ADMIN')")
    @Operation(
            summary = "Upload an image (JPEG, PNG, or WebP, max 5MB)",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<ApiResponse<MediaUploadResponse>> uploadImage(
            @RequestParam("file") MultipartFile file
    ) {
        MediaUploadResponse uploaded = storageService.uploadImage(file);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tải ảnh lên thành công", uploaded));
    }

    @GetMapping("/{objectKey}")
    @Operation(summary = "Fetch a stored image by object key")
    public ResponseEntity<byte[]> getImage(@PathVariable String objectKey) {
        LoadedMedia media = storageService.loadImage(objectKey);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(media.contentType()))
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                .header("X-Content-Type-Options", "nosniff")
                .body(media.bytes());
    }
}
