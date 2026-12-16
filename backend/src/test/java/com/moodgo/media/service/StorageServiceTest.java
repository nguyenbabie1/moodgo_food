package com.moodgo.media.service;

import com.moodgo.config.MinioProperties;
import com.moodgo.media.dto.LoadedMedia;
import com.moodgo.media.dto.MediaUploadResponse;
import io.minio.BucketExistsArgs;
import io.minio.GetObjectArgs;
import io.minio.GetObjectResponse;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.ObjectWriteResponse;
import io.minio.PutObjectArgs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StorageServiceTest {

    @Mock
    private MinioClient minioClient;

    private StorageService storageService;

    @BeforeEach
    void setUp() {
        MinioProperties properties = new MinioProperties(
                "http://localhost:9010",
                "moodgo_minio_dev",
                "secret",
                "moodgo-media",
                null,
                Boolean.TRUE
        );
        storageService = new StorageService(minioClient, properties);
    }

    @Test
    void uploadImageShouldAcceptValidJpegPngAndWebpMagicBytes() throws Exception {
        when(minioClient.bucketExists(any(BucketExistsArgs.class))).thenReturn(false);
        when(minioClient.putObject(any(PutObjectArgs.class))).thenReturn(mock(ObjectWriteResponse.class));

        byte[] jpegBytes = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
        MockMultipartFile jpegFile = new MockMultipartFile("file", "photo.jpg", "image/jpeg", jpegBytes);

        MediaUploadResponse jpegRes = storageService.uploadImage(jpegFile);
        assertThat(jpegRes.objectKey()).matches(StorageService.OBJECT_KEY_PATTERN);
        assertThat(jpegRes.objectKey()).endsWith(".jpg");
        assertThat(jpegRes.url()).isEqualTo("/api/media/" + jpegRes.objectKey());
        assertThat(jpegRes.contentType()).isEqualTo("image/jpeg");
        assertThat(jpegRes.sizeBytes()).isEqualTo(jpegBytes.length);

        verify(minioClient).makeBucket(any(MakeBucketArgs.class));

        byte[] pngBytes = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile pngFile = new MockMultipartFile("file", "receipt.png", "image/png", pngBytes);

        MediaUploadResponse pngRes = storageService.uploadImage(pngFile);
        assertThat(pngRes.objectKey()).endsWith(".png");
        assertThat(pngRes.contentType()).isEqualTo("image/png");

        byte[] webpBytes = new byte[]{'R', 'I', 'F', 'F', 0x24, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 'V', 'P', '8'};
        MockMultipartFile webpFile = new MockMultipartFile("file", "cafe.webp", "image/webp", webpBytes);

        MediaUploadResponse webpRes = storageService.uploadImage(webpFile);
        assertThat(webpRes.objectKey()).endsWith(".webp");
        assertThat(webpRes.contentType()).isEqualTo("image/webp");
    }

    @Test
    void uploadImageShouldRejectFakeExeAndPlainTextFiles() throws Exception {
        byte[] exeBytes = new byte[]{'M', 'Z', (byte) 0x90, 0x00, 0x03, 0x00};
        MockMultipartFile fakeExe = new MockMultipartFile("file", "malware.jpg", "image/jpeg", exeBytes);

        byte[] textBytes = "hello not an image".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile fakeTxt = new MockMultipartFile("file", "notes.png", "image/png", textBytes);

        assertThatThrownBy(() -> storageService.uploadImage(fakeExe))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("JPEG, PNG hoặc WebP");

        assertThatThrownBy(() -> storageService.uploadImage(fakeTxt))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("JPEG, PNG hoặc WebP");

        verify(minioClient, never()).putObject(any(PutObjectArgs.class));
    }

    @Test
    void uploadImageShouldRejectFilesLargerThan5Mb() throws Exception {
        byte[] oversized = new byte[(int) StorageService.MAX_FILE_SIZE_BYTES + 1];
        oversized[0] = (byte) 0xFF;
        oversized[1] = (byte) 0xD8;
        oversized[2] = (byte) 0xFF;
        MockMultipartFile bigFile = new MockMultipartFile("file", "huge.jpg", "image/jpeg", oversized);

        assertThatThrownBy(() -> storageService.uploadImage(bigFile))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("5MB");

        verify(minioClient, never()).putObject(any(PutObjectArgs.class));
    }

    @Test
    void loadImageShouldBlockPathTraversalAndInvalidKeys() throws Exception {
        assertThatThrownBy(() -> storageService.loadImage("../secret"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storageService.loadImage("../../etc/passwd"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storageService.loadImage("subdir/" + UUID.randomUUID() + ".jpg"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storageService.loadImage(UUID.randomUUID() + ".exe"))
                .isInstanceOf(IllegalArgumentException.class);

        verify(minioClient, never()).getObject(any(GetObjectArgs.class));
    }

    @Test
    void loadImageShouldReturnBytesAndContentTypeForValidKey() throws Exception {
        String key = UUID.randomUUID() + ".png";
        byte[] payload = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47};
        GetObjectResponse mockResponse = mock(GetObjectResponse.class);
        when(mockResponse.readAllBytes()).thenReturn(payload);
        when(minioClient.getObject(any(GetObjectArgs.class))).thenReturn(mockResponse);

        LoadedMedia media = storageService.loadImage(key);

        assertThat(media.bytes()).isEqualTo(payload);
        assertThat(media.contentType()).isEqualTo("image/png");
    }

    @Test
    void uploadImageShouldSkipBucketCreationWhenAutoCreateIsDisabledForSupabaseS3() throws Exception {
        MinioProperties supabaseProps = new MinioProperties(
                "https://demo.storage.supabase.co/storage/v1/s3",
                "s3-access-key",
                "s3-secret-key",
                "moodgo-media",
                "ap-southeast-1",
                false
        );
        StorageService supabaseStorage = new StorageService(minioClient, supabaseProps);
        when(minioClient.putObject(any(PutObjectArgs.class))).thenReturn(mock(ObjectWriteResponse.class));

        byte[] pngBytes = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile pngFile = new MockMultipartFile("file", "menu.png", "image/png", pngBytes);

        MediaUploadResponse res = supabaseStorage.uploadImage(pngFile);

        assertThat(res.objectKey()).endsWith(".png");
        verify(minioClient, never()).bucketExists(any(BucketExistsArgs.class));
        verify(minioClient, never()).makeBucket(any(MakeBucketArgs.class));
        verify(minioClient).putObject(any(PutObjectArgs.class));
    }
}
