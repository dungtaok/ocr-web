package com.dkd.clients.document;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class DataRequest {
    String id;
    String base64Img;
    String objectKey;
    String bucket;
}
