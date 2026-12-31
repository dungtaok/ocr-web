package com.dkd.document;

import com.dkd.amqp.RabbitMQMessageProducer;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.netflix.eureka.EnableEurekaClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;

import java.util.Locale;

@SpringBootApplication(
    scanBasePackages = {
            "com.dkd.document",
            "com.dkd.amqp"
    }
)
@EnableEurekaClient
public class DocumentApplication {
    public static void main(String[] args) {
        SpringApplication.run(DocumentApplication.class, args);
    }

    // test kết nối rabbit mq
//    @Bean
//    CommandLineRunner commandLineRunner(RabbitMQMessageProducer producer, DocumentConfig documentConfig){
//        return  args -> {
//            producer.publish("Hello test processs!", documentConfig.getInternalExchange(), documentConfig.getDocumentProcessRoutingKey());
//        };
//    }
//    public record Person(String name, Integer age){}
}