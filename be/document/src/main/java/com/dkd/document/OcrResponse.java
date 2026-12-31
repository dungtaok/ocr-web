package com.dkd.document;


import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;
import java.util.Map;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OcrResponse { // cái này là chỉ trả về text khi mà sử dụng fetch lần 2 để tìm kiếm dữ liệu ocr
    String status;
    String result;
    String html;

    private List<Map<String, Object>> blocks;
    // Map metadata thành Map
    private Map<String, Object> metadata;
}
