package com.moodgo.media.service;

import com.moodgo.common.exception.ResourceNotFoundException;
import com.moodgo.config.MinioProperties;
import com.moodgo.config.StorageProperties;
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
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.Duration;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

@Slf4j
@Service
public class StorageService {

    public static final long MAX_FILE_SIZE_BYTES = 5L * 1024 * 1024;
    public static final Pattern OBJECT_KEY_PATTERN =
            Pattern.compile("^[a-fA-F0-9-]{36}\\.(jpg|jpeg|png|webp)$");

    private static final int CONNECT_TIMEOUT_MS = (int) Duration.ofSeconds(5).toMillis();
    private static final int READ_TIMEOUT_MS = (int) Duration.ofSeconds(15).toMillis();

    private final MinioClient minioClient;
    private final MinioProperties minioProperties;
    private final StorageProperties storageProperties;
    private final RestClient supabaseRestClient;
    private final AtomicBoolean bucketReady = new AtomicBoolean(false);

    @Autowired
    public StorageService(
            ObjectProvider<MinioClient> minioClientProvider,
            MinioProperties minioProperties,
            StorageProperties storageProperties
    ) {
        this(
                minioClientProvider.getIfAvailable(),
                minioProperties,
                storageProperties,
                buildDefaultRestClient()
        );
    }

    public StorageService(MinioClient minioClient, MinioProperties minioProperties) {
        this(
                minioClient,
                minioProperties,
                new StorageProperties("minio", "", "", minioProperties != null ? minioProperties.bucket() : "moodgo-media"),
                buildDefaultRestClient()
        );
    }

    public StorageService(
            MinioClient minioClient,
            MinioProperties minioProperties,
            StorageProperties storageProperties,
            RestClient supabaseRestClient
    ) {
        this.minioClient = minioClient;
        this.minioProperties = minioProperties;
        this.storageProperties = storageProperties != null
                ? storageProperties
                : new StorageProperties("minio", "", "", minioProperties != null ? minioProperties.bucket() : "moodgo-media");
        this.supabaseRestClient = supabaseRestClient != null ? supabaseRestClient : buildDefaultRestClient();
    }

    private static RestClient buildDefaultRestClient() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(CONNECT_TIMEOUT_MS);
        requestFactory.setReadTimeout(READ_TIMEOUT_MS);
        return RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }

    @PostConstruct
    void initBucketSafely() {
        if (isSupabaseProvider()) {
            log.info("Storage provider is 'supabase' (bucket='{}'); skipping MinIO bucket verification.",
                    resolveSupabaseBucket());
            return;
        }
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

        String objectKey = UUID.randomUUID() + "." + detected.extension();
        if (isSupabaseProvider()) {
            uploadToSupabase(objectKey, bytes, detected);
        } else {
            uploadToMinio(objectKey, bytes, detected);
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

        if (isSupabaseProvider()) {
            return loadFromSupabase(objectKey);
        }
        return loadFromMinio(objectKey);
    }

    private void uploadToMinio(String objectKey, byte[] bytes, DetectedImageType detected) {
        if (minioClient == null) {
            throw new IllegalStateException("MinIO client chưa được khởi tạo");
        }
        ensureBucketExists();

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
    }

    private LoadedMedia loadFromMinio(String objectKey) {
        if (minioClient == null) {
            throw new IllegalStateException("MinIO client chưa được khởi tạo");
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

    private void uploadToSupabase(String objectKey, byte[] bytes, DetectedImageType detected) {
        String objectUrl = buildSupabaseObjectUrl(objectKey);
        String serviceRoleKey = requireSupabaseServiceRoleKey();

        try {
            supabaseRestClient.post()
                    .uri(objectUrl)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + serviceRoleKey)
                    .header("apikey", serviceRoleKey)
                    .header("x-upsert", "true")
                    .contentType(MediaType.parseMediaType(detected.contentType()))
                    .body(bytes)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            log.error("Supabase Storage upload failed for object '{}' (HTTP {})",
                    objectKey, ex.getStatusCode().value());
            throw new IllegalStateException("Không thể lưu trữ ảnh lên hệ thống lưu trữ", ex);
        } catch (Exception ex) {
            log.error("Unexpected error while uploading object '{}' to Supabase Storage", objectKey, ex);
            throw new IllegalStateException("Không thể lưu trữ ảnh lên hệ thống lưu trữ", ex);
        }
    }

    private LoadedMedia loadFromSupabase(String objectKey) {
        String objectUrl = buildSupabaseObjectUrl(objectKey);
        String serviceRoleKey = requireSupabaseServiceRoleKey();

        try {
            byte[] bytes = supabaseRestClient.get()
                    .uri(objectUrl)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + serviceRoleKey)
                    .header("apikey", serviceRoleKey)
                    .retrieve()
                    .body(byte[].class);

            if (bytes == null || bytes.length == 0) {
                throw new ResourceNotFoundException("Không tìm thấy tệp ảnh: " + objectKey);
            }
            return new LoadedMedia(bytes, resolveContentType(objectKey));
        } catch (ResourceNotFoundException ex) {
            throw ex;
        } catch (RestClientResponseException ex) {
            int statusCode = ex.getStatusCode().value();
            String body = ex.getResponseBodyAsString();
            String lowerBody = body != null ? body.toLowerCase(Locale.ROOT) : "";
            if (statusCode == 404
                    || (statusCode == 400 && (lowerBody.contains("not found")
                    || lowerBody.contains("not_found")
                    || lowerBody.contains("404")
                    || lowerBody.contains("nosuchkey")))) {
                throw new ResourceNotFoundException("Không tìm thấy tệp ảnh: " + objectKey);
            }
            log.error("Supabase Storage error while loading object '{}' (HTTP {})", objectKey, statusCode);
            throw new IllegalStateException("Không thể tải ảnh từ hệ thống lưu trữ", ex);
        } catch (Exception ex) {
            log.error("Unexpected error while loading object '{}' from Supabase Storage", objectKey, ex);
            throw new IllegalStateException("Không thể tải ảnh từ hệ thống lưu trữ", ex);
        }
    }

    private boolean isSupabaseProvider() {
        return storageProperties != null && storageProperties.isSupabaseProvider();
    }

    private String resolveSupabaseBucket() {
        if (storageProperties != null && storageProperties.supabaseBucket() != null
                && !storageProperties.supabaseBucket().isBlank()) {
            return storageProperties.supabaseBucket().trim();
        }
        if (minioProperties != null && minioProperties.bucket() != null
                && !minioProperties.bucket().isBlank()) {
            return minioProperties.bucket().trim();
        }
        return "moodgo-media";
    }

    private String buildSupabaseObjectUrl(String objectKey) {
        String rawUrl = storageProperties != null ? storageProperties.supabaseUrl() : null;
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new IllegalStateException("Thiếu cấu hình SUPABASE_URL cho chế độ lưu trữ Supabase");
        }
        String baseUrl = rawUrl.trim().replaceAll("/+$", "");
        String bucket = resolveSupabaseBucket();
        return baseUrl + "/storage/v1/object/" + bucket + "/" + objectKey;
    }

    private String requireSupabaseServiceRoleKey() {
        String key = storageProperties != null ? storageProperties.supabaseServiceRoleKey() : null;
        if (key == null || key.isBlank()) {
            throw new IllegalStateException("Thiếu cấu hình SUPABASE_SERVICE_ROLE_KEY cho chế độ lưu trữ Supabase");
        }
        return key.trim();
    }

    private void ensureBucketExists() {
        if (bucketReady.get()) {
            return;
        }
        if (!minioProperties.isAutoCreateBucket()) {
            bucketReady.set(true);
            return;
        }
        if (minioClient == null) {
            throw new IllegalStateException("MinIO client chưa được khởi tạo");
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
