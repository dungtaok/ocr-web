package com.dkd.document;

import com.fasterxml.jackson.annotation.JsonRawValue;
import lombok.*;
import lombok.experimental.FieldDefaults;
import org.hibernate.annotations.GenericGenerator;

import javax.persistence.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Data
@Builder(toBuilder = true)
@AllArgsConstructor
@NoArgsConstructor
@Entity
@FieldDefaults(level = AccessLevel.PRIVATE)
@Table(name = "documents")
public class Document {
    @Id
    @GeneratedValue(generator = "uuid2")
    @GenericGenerator(name = "uuid2", strategy = "org.hibernate.id.UUIDGenerator")
    String id;

    String userId;
    LocalDateTime createdAt;

//    byte[] fileData;
    @Column(columnDefinition = "TEXT")
    String base64FileData;

    String objectKey;

    String status;

    String fileName;

    String contentType;

    String fileExtension;

    long fileSize;

    @Column(columnDefinition = "TEXT")
    String result;
    @Column(columnDefinition = "TEXT")
    String html;

    @Column(columnDefinition = "TEXT")
    @JsonRawValue
    String blocks;

    // Map metadata thành Map
    @Column(columnDefinition = "TEXT")
    @JsonRawValue
    String metadata;
}
