package com.moodgo.media.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.config.MinioProperties;
import com.moodgo.media.dto.LoadedMedia;
import com.moodgo.media.dto.MediaUploadResponse;
import io.minio.BucketExistsArgs;
import io.minio.GetObjectArgs;
import io.minio.GetObjectResponse;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.errors.ErrorResponseException;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class StorageService {

    public static final long MAX_FILE_SIZE_BYTES = 5L * 1024 * 1024;
    public static final Pattern OBJECT_KEY_PATTERN =
            Pattern.compile("^[a-fA-F0-9-]{36}\\.(jpg|jpeg|png|webp)$");

    private final MinioClient minioClient;
    private final MinioProperties minioProperties;
    private final AtomicBoolean bucketReady = new AtomicBoolean(false);

    @PostConstruct
    void initBucketSafely() {
        try {
            ensureBucketExists();
        } catch (Exception ex) {
            log.warn("MinIO bucket '{}' could not be verified at startup (will retry on demand): {}",
                    minioProperties.bucket(), ex.getMessage());
        }
    }

    public static boolean isValidObjectKey(String objectKey) {
        return objectKey != null && OBJECT_KEY_PATTERN.matcher(objectKey).matches();
    }

    public MediaUploadResponse uploadImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Tệp ảnh không được để trống");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new IllegalArgumentException("Kích thước ảnh không được vượt quá 5MB");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new IllegalArgumentException("Không thể đọc dữ liệu tệp ảnh tải lên", ex);
        }

        if (bytes.length == 0) {
            throw new IllegalArgumentException("Tệp ảnh không được để trống");
        }
        if (bytes.length > MAX_FILE_SIZE_BYTES) {
            throw new IllegalArgumentException("Kích thước ảnh không được vượt quá 5MB");
        }

        DetectedImageType detected = detectImageType(bytes);
        if (detected == null) {
            throw new IllegalArgumentException("Chỉ chấp nhận tệp ảnh thực tế định dạng JPEG, PNG hoặc WebP");
        }

        ensureBucketExists();

        String objectKey = UUID.randomUUID() + "." + detected.extension();
        try (ByteArrayInputStream inputStream = new ByteArrayInputStream(bytes)) {
            minioClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(minioProperties.bucket())
                            .object(objectKey)
                            .stream(inputStream, bytes.length, -1)
                            .contentType(detected.contentType())
                            .build()
            );
        } catch (Exception ex) {
            log.error("Failed to upload object '{}' to MinIO bucket '{}'", objectKey, minioProperties.bucket(), ex);
            throw new IllegalStateException("Không thể lưu trữ ảnh lên hệ thống lưu trữ", ex);
        }

        return new MediaUploadResponse(
                objectKey,
                "/api/media/" + objectKey,
                detected.contentType(),
                bytes.length
        );
    }

    public LoadedMedia loadImage(String objectKey) {
        if (!isValidObjectKey(objectKey)) {
            throw new IllegalArgumentException("Mã ảnh không hợp lệ");
        }

        try (GetObjectResponse response = minioClient.getObject(
                GetObjectArgs.builder()
                        .bucket(minioProperties.bucket())
                        .object(objectKey)
                        .build()
        )) {
            byte[] bytes = response.readAllBytes();
            String contentType = resolveContentType(objectKey);
            return new LoadedMedia(bytes, contentType);
        } catch (ErrorResponseException ex) {
            String errorCode = ex.errorResponse() != null ? ex.errorResponse().code() : "";
            int statusCode = ex.response() != null ? ex.response().code() : 0;
            if ("NoSuchKey".equalsIgnoreCase(errorCode)
                    || "NoSuchObject".equalsIgnoreCase(errorCode)
                    || "NoSuchBucket".equalsIgnoreCase(errorCode)
                    || statusCode == 404) {
                throw new ResourceNotFoundException("Không tìm thấy tệp ảnh: " + objectKey);
            }
            log.error("MinIO error while loading object '{}': {}", objectKey, ex.getMessage(), ex);
            throw new IllegalStateException("Không thể tải ảnh từ hệ thống lưu trữ", ex);
        } catch (Exception ex) {
            log.error("Unexpected error while loading object '{}'", objectKey, ex);
            throw new IllegalStateException("Không thể tải ảnh từ hệ thống lưu trữ", ex);
        }
    }

    private void ensureBucketExists() {
        if (bucketReady.get()) {
            return;
        }
        if (!minioProperties.isAutoCreateBucket()) {
            bucketReady.set(true);
            return;
        }
        String bucket = minioProperties.bucket();
        try {
            boolean exists = minioClient.bucketExists(
                    BucketExistsArgs.builder().bucket(bucket).build()
            );
            if (!exists) {
                minioClient.makeBucket(
                        MakeBucketArgs.builder().bucket(bucket).build()
                );
                log.info("Created MinIO bucket '{}'", bucket);
            }
            bucketReady.set(true);
        } catch (Exception ex) {
            throw new IllegalStateException("Không thể khởi tạo bucket lưu trữ MinIO: " + bucket, ex);
        }
    }

    private DetectedImageType detectImageType(byte[] bytes) {
        // JPEG: FF D8 FF
        if (bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF
                && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF) {
            return new DetectedImageType("jpg", "image/jpeg");
        }

        // PNG: 89 50 4E 47
        if (bytes.length >= 4
                && (bytes[0] & 0xFF) == 0x89
                && (bytes[1] & 0xFF) == 0x50
                && (bytes[2] & 0xFF) == 0x4E
                && (bytes[3] & 0xFF) == 0x47) {
            return new DetectedImageType("png", "image/png");
        }

        // WebP: RIFF....WEBP
        if (bytes.length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') {
            return new DetectedImageType("webp", "image/webp");
        }

        return null;
    }

    private String resolveContentType(String objectKey) {
        String lower = objectKey.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png")) {
            return "image/png";
        }
        if (lower.endsWith(".webp")) {
            return "image/webp";
        }
        return "image/jpeg";
    }

    private record DetectedImageType(String extension, String contentType) {
    }
}
