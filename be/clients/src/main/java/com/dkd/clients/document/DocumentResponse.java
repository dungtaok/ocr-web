package com.dkd.clients.document;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class DocumentResponse {
    String id;
    String userId;
    LocalDateTime createdAt;
//    byte[] fileData;
    String base64FileData;
    String status;
    String result;

    String fileName;

    String contentType;

    String fileExtension;

    long fileSize;

    String html;

    String imageUrl;
}


