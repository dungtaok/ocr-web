package com.dkd.document;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.dkd.clients.document.DataRequest;
import com.dkd.clients.document.DataResponse;
import com.dkd.clients.document.DocumentResponse;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import com.fasterxml.jackson.databind.ObjectMapper;


import java.io.IOException;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.TimeUnit;

import com.dkd.document.rabbitmq.DocumentProducer;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true)
public class DocumentService {
    ObjectMapper objectMapper;
    DocumentRepository documentRepository;
    DocumentProducer documentProducer;
    DocumentConfig documentConfig;
    S3StorageService s3StorageService;
//    UserService userService;

//    public List<DocumentResponse> getOcrHistory(String userId){
//        List<Document> documents = documentRepository.findAllByUserId(userId);
//
//        List<DocumentResponse> responseList = documents.stream().map(document -> {
//            return DocumentResponse.builder()
//                    .documentId(document.getId())
//                    .result("Unknown")
//                    .precision(99)
//                    .build();
//        }).toList();
//
//        return responseList;
//    }

    public void ocrData(DocumentRequest request) throws IOException { // request chỉ chứa file
            MultipartFile file = request.getFile();
            byte[] dataBytes = file.getBytes();
            String base64Image = Base64.getEncoder().encodeToString(dataBytes);

        Document document = saveDocument(request);

        DataRequest dataRequestRequest = DataRequest
                .builder()
                .base64Img(base64Image)
                .id(document.getId())
                .build();

        documentProducer.sendDocumentForProcessing(dataRequestRequest, documentConfig);
    }

    public void updateDocument(String id, DataResponse response) throws JsonProcessingException { // khi có kết quả trả về thì cập nhật cái này
        Document document = documentRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document is not exited!"));

//        document.setStatus(response.getStatus());
//        document.setResult(response.getResult());

        document = document.toBuilder()
                .status(response.getStatus())
                .result(response.getResult())
                .html(response.getHtml())
                .blocks(objectMapper.writeValueAsString(response.getBlocks()))
                .metadata(objectMapper.writeValueAsString(response.getMetadata()))
                .build();
        documentRepository.saveAndFlush(document);
    }

//    public User getCurrentUser(){
//        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
//
//        if(authentication == null || !authentication.isAuthenticated()
//                || "anonymousUser".equals(authentication.getName())){
//            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập");
//        }
//
//        String username = authentication.getName();
//        return userRepository.findByUsername(username)
//                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User không tồn tại"));
//    }

    public Document saveDocument(DocumentRequest request) throws IOException {
        MultipartFile file = request.getFile();
        byte[] dataBytes = file.getBytes();
        String originalFileName = StringUtils.cleanPath(Objects.requireNonNull(file.getOriginalFilename()));
        String ext = "";
        int dotIdx = originalFileName.lastIndexOf('.');
        if (dotIdx >= 0) {
            ext = originalFileName.substring(dotIdx);
        }
        String objectKey = "documents/" + UUID.randomUUID() + ext;
        s3StorageService.upload(objectKey, dataBytes, file.getContentType());

        Document document = Document.builder()
                .createdAt(LocalDateTime.now())
                .status("pending")
                .objectKey(objectKey)
                .result("")
                .fileName(originalFileName)
                .fileSize(file.getSize())
                .contentType(file.getContentType())
                .userId(request.getUserId())
                .build();

        documentRepository.saveAndFlush(document);
        return document;
    }

    public OcrIdResponse getIdOcrData(DocumentRequest request) throws IOException {
        Document document = saveDocument(request);

        DataRequest dataRequestRequest = DataRequest
                .builder()
                .id(document.getId())
                .objectKey(document.getObjectKey())
                .bucket(s3StorageService.getBucket())
                .build();

        documentProducer.sendDocumentForProcessing(dataRequestRequest, documentConfig);

        return OcrIdResponse.builder().id(document.getId()).build();
    }

    public OcrResponse getOcrData(String id) {
        Document document = documentRepository.findById(id).orElseThrow(()
                -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document is not existed!"));
        String result = "";
        if(document.getResult()!=null && !document.getResult().isEmpty() && !document.getResult().isBlank()){
            result = document.getResult();
        }

        OcrResponse response = OcrResponse.builder()
                .status(document.getStatus())
                .html(document.getHtml())
                .result(result)
                .build();

        try {
            // Ép chuỗi thành Map
            if (document.getMetadata() != null) {
                Map<String, Object> mapMetadata = objectMapper.readValue(
                        document.getMetadata(),
                        new TypeReference<Map<String, Object>>() {}
                );
                response.setMetadata(mapMetadata);
            }

            // Ép chuỗi thành List<Map>
            if (document.getBlocks() != null) {
                List<Map<String, Object>> listBlocks = objectMapper.readValue(
                        document.getBlocks(),
                        new TypeReference<List<Map<String, Object>>>() {}
                );
                response.setBlocks(listBlocks);
            }
        } catch (Exception e) {
            throw new RuntimeException(e);
        }

        return response;
    }

    public List<DocumentResponse> getOcrHistoryByUserId(String userId) {
        List<Document> documentList = documentRepository.findAllByUserId(userId);
        List<DocumentResponse> responseList = new ArrayList<>();

        if(!documentList.isEmpty()){
            responseList = documentList.stream().map(document -> DocumentResponse
                    .builder()
                    .id(document.getId())
                    .userId(document.getUserId())
                    .status(document.getStatus())
                    .result(document.getResult())
                    .createdAt(document.getCreatedAt())
                    .base64FileData(document.getObjectKey() == null ? document.getBase64FileData() : null)
                    .imageUrl("/api/documents/" + document.getId() + "/image")
                    .fileSize(document.getFileSize())
                    .fileName(document.getFileName())
                    .contentType(document.getContentType())
                    .build()).toList();
        }

        return responseList;
    }

    public DocumentResponse getOcrDataDetail(String documentId) {
        Document document = documentRepository.findById(documentId).orElseThrow(()
                -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document is not existed!"));
        DocumentResponse documentResponse = DocumentResponse
                                            .builder()
                                            .id(document.getId())
                                            .userId(document.getUserId())
                                            .status(document.getStatus())
                                            .result(document.getResult())
                                            .createdAt(document.getCreatedAt())
                                            .base64FileData(document.getObjectKey() == null ? document.getBase64FileData() : null)
                                            .imageUrl("/api/documents/" + document.getId() + "/image")
                                            .fileSize(document.getFileSize())
                                            .fileName(document.getFileName())
                                            .contentType(document.getContentType())
                                            .html(document.getHtml())
                                            .build();
        return documentResponse;
    }

    public ResponseEntity<byte[]> getDocumentImage(String documentId) {
        Document document = documentRepository.findById(documentId).orElseThrow(()
                -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document is not existed!"));

        byte[] imageBytes;
        if (document.getObjectKey() != null && !document.getObjectKey().isBlank()) {
            imageBytes = s3StorageService.download(document.getObjectKey());
        } else if (document.getBase64FileData() != null && !document.getBase64FileData().isBlank()) {
            imageBytes = Base64.getDecoder().decode(document.getBase64FileData());
        } else {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image data not found!");
        }

        MediaType mediaType = MediaType.IMAGE_PNG;
        if (document.getContentType() != null && !document.getContentType().isBlank()) {
            try {
                mediaType = MediaType.parseMediaType(document.getContentType());
            } catch (Exception ignored) {
            }
        }

        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(imageBytes);
    }

    public void updateDocumentResult(String id, DocumentUpdateResultRequest request) {
        Document document = documentRepository.findById(id).orElseThrow(()
                -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document is not exited!"));

        document.setHtml(request.getHtml());

        documentRepository.saveAndFlush(document);
    }
}
