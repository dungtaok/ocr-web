package com.dkd.document;

import lombok.*;
import lombok.experimental.FieldDefaults;

import javax.persistence.*;
import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Entity
@FieldDefaults(level = AccessLevel.PRIVATE)
@Table(name = "ocr_data")
public class OcrData {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    String id;

    String documentId;
    String documentName;
    String userId;
    LocalDateTime createdAt;
    String result;
    Integer precision;
}
