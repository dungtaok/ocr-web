package com.dkd.clients.document;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;

@FeignClient(name = "document")
public interface DocumentClient {

    @GetMapping(path = "api/documents/history/{userId}")
    List<DocumentResponse> getOcrHistory(@PathVariable("userId") String userId);


}
