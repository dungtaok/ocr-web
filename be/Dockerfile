# Multi-stage Dockerfile build từng Spring Boot microservice (apigw / user / document)
FROM maven:3.9.6-eclipse-temurin-17 AS builder
WORKDIR /build

ARG MODULE
COPY pom.xml .
COPY amqp amqp
COPY apigw apigw
COPY auth auth
COPY clients clients
COPY config config
COPY document document
COPY eureka_server eureka_server
COPY user user

RUN mvn -pl ${MODULE} -am clean package -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

ARG MODULE
COPY --from=builder /build/${MODULE}/target/${MODULE}-*.jar /app/app.jar

ENV JAVA_OPTS="-Xms64m -Xmx160m -XX:+UseSerialGC"
ENV SPRING_PROFILES_ACTIVE=docker

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
