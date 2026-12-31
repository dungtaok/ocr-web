package com.dkd.clients.document;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class DataResponse {
    String id;
    String status;
    String result;
    String html;

    private List<Map<String, Object>> blocks;

    // Map metadata thành Map
    private Map<String, Object> metadata;
}
