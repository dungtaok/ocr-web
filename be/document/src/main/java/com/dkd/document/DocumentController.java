package com.dkd.document;

import com.dkd.clients.document.DataResponse;
import com.dkd.clients.document.DocumentResponse;
import com.dkd.document.rabbitmq.DocumentProducer;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.ws.rs.Path;
import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@CrossOrigin(origins = "*")
public class DocumentController {

    DocumentService documentService;
    DocumentProducer documentProducer;

//    @GetMapping("/history/{userId}")
//    public List<DocumentResponse> getOcrHistory(@PathVariable("userId") String userId){
//        return documentService.getOcrHistory(userId);
//    }

    @PostMapping("/ocr/id")
    public OcrIdResponse getIdOcrData(@ModelAttribute DocumentRequest request) throws IOException { // hàm này trả về id của document
        return documentService.getIdOcrData(request);
    }

    @GetMapping("/ocr/data/{id}")
    public OcrResponse getOcrData(@PathVariable("id") String id){ // lấy dữ liệu
        return documentService.getOcrData(id);
    }

    @GetMapping("/ocr/history/{id}")
    public List<DocumentResponse> getOcrHitoryList(@PathVariable("id") String userId){ // hàm này trả về id của document
        return documentService.getOcrHistoryByUserId(userId);
    }

    @GetMapping("/ocr/history/detail/{id}")
    public DocumentResponse getOcrHitoryDetail(@PathVariable("id") String documentId){ // hàm này trả về id của document
        return documentService.getOcrDataDetail(documentId);
    }

    @GetMapping("/{id}/image")
    public ResponseEntity<byte[]> getDocumentImage(@PathVariable("id") String documentId) {
        return documentService.getDocumentImage(documentId);
    }

    @PostMapping("/{id}")
    public void updateDocumentResult(@PathVariable("id") String id, @RequestBody DocumentUpdateResultRequest request) { // hàm này trả về id của document
        documentService.updateDocumentResult(id, request);
    }

}
