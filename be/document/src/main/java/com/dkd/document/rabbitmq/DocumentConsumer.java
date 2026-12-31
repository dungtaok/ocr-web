package com.dkd.document.rabbitmq;

import com.dkd.clients.document.DataResponse;
import com.dkd.clients.document.DocumentResponse;
import com.dkd.document.DocumentService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.apache.logging.log4j.message.ReusableMessage;
import org.springframework.amqp.rabbit.annotation.RabbitHandler;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true)
public class DocumentConsumer {
    DocumentService documentService;

    @RabbitListener(queues = "${rabbitmq.queue.document-result}")
    public void comsumer(DataResponse dataResponse){ // nhận dữ liệu từ result-queue
        // xử lí response nhận được từ ai-service
            try {
                documentService.updateDocument(dataResponse.getId(), dataResponse);
            } catch (Exception e) {
                e.printStackTrace();
            }

    }
}
