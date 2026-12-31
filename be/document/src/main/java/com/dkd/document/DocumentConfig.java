package com.dkd.document;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DocumentConfig {

    @Value("${rabbitmq.exchanges.internal}")
    private String internalExchange;

    @Value("${rabbitmq.queue.document-result}")
    private String documentResultQueue;

    @Value("${rabbitmq.queue.document-processing}")
    private String documentProcessingQueue;

    @Value("${rabbitmq.routing-keys.document-processing}")
    private String documentProcessRoutingKey;

    @Value("${rabbitmq.routing-keys.document-result}")
    private String getDocumentResultRoutingKey;

    // Cổng nhận mọi kết nối và truyền dữ liệu
    @Bean
    public TopicExchange internalTopicExchange() {
        return new TopicExchange(this.internalExchange);
}

    // hàng đợi cho kết quả từ ai-service trả về
    @Bean
    public Queue resultQueue() {
        return new Queue(this.documentResultQueue);
    }
    
    @Bean 
    public Queue processQueue(){
        return new Queue(this.documentProcessingQueue);
    }

    // với những dữ liệu mà có result-routingkey -> result queue
    @Bean
    public Binding documentResultBinding() {
        return BindingBuilder
                .bind(resultQueue()) // đi
                .to(internalTopicExchange())
                .with(this.getDocumentResultRoutingKey);
    }

    @Bean
    public Binding documentProcessingBinding(){
        return BindingBuilder
                .bind(processQueue())
                .to(internalTopicExchange())
                .with(this.getDocumentProcessRoutingKey());
    }

    public String getInternalExchange() {
        return internalExchange;
    }

    public String getDocumentResultQueue() {
        return documentResultQueue;
    }

    public String getDocumentProcessingQueue(){
        return documentProcessingQueue;
    }

    public String getDocumentProcessRoutingKey() {
        return documentProcessRoutingKey;
    }

    public String getGetDocumentResultRoutingKey() {
        return getDocumentResultRoutingKey;
    }
}
