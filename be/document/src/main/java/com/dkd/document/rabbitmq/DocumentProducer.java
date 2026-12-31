package com.dkd.document.rabbitmq;

import com.dkd.amqp.RabbitMQMessageProducer;
import com.dkd.clients.document.DataRequest;
import com.dkd.document.DocumentConfig;
import com.dkd.document.DocumentRequest;
import com.dkd.document.DocumentService;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true)
public class DocumentProducer {
    RabbitMQMessageProducer rabbitMQMessageProducer;

    public void sendDocumentForProcessing(DataRequest request, DocumentConfig documentConfig) { // đẩy dữ liệu tới process-queue
        rabbitMQMessageProducer.publish(request, documentConfig.getInternalExchange(), documentConfig.getDocumentProcessRoutingKey());
    }
}
