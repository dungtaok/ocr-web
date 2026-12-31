package com.dkd.document;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import javax.annotation.PostConstruct;
import java.net.URI;

@Slf4j
@Service
public class S3StorageService {

    @Value("${s3.endpoint:http://localhost:9000}")
    private String endpoint;

    @Value("${s3.access-key:rustfsadmin}")
    private String accessKey;

    @Value("${s3.secret-key:rustfsadmin123}")
    private String secretKey;

    @Value("${s3.bucket:ocr-documents}")
    private String bucket;

    @Value("${s3.region:us-east-1}")
    private String region;

    private S3Client s3Client;

    @PostConstruct
    public void init() {
        this.s3Client = S3Client.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey, secretKey)))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(true)
                        .build())
                .build();
        ensureBucketExists();
    }

    public void ensureBucketExists() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
        } catch (NoSuchBucketException e) {
            createBucket();
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                createBucket();
            } else {
                log.warn("Không thể kiểm tra bucket '{}' lúc khởi động: {}", bucket, e.getMessage());
            }
        } catch (Exception e) {
            log.warn("S3 chưa sẵn sàng lúc khởi động ({}): {}", endpoint, e.getMessage());
        }
    }

    private void createBucket() {
        try {
            s3Client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
            log.info("Đã tạo S3 bucket: {}", bucket);
        } catch (Exception e) {
            log.warn("Không thể tạo bucket '{}': {}", bucket, e.getMessage());
        }
    }

    public String getBucket() {
        return bucket;
    }

    public void upload(String objectKey, byte[] data, String contentType) {
        ensureBucketExists();
        PutObjectRequest putRequest = PutObjectRequest.builder()
                .bucket(bucket)
                .key(objectKey)
                .contentType(contentType != null ? contentType : "application/octet-stream")
                .build();
        s3Client.putObject(putRequest, RequestBody.fromBytes(data));
    }

    public byte[] download(String objectKey) {
        GetObjectRequest getRequest = GetObjectRequest.builder()
                .bucket(bucket)
                .key(objectKey)
                .build();
        return s3Client.getObjectAsBytes(getRequest).asByteArray();
    }
}
