FROM rabbitmq:3.13-management-alpine
RUN apk upgrade --no-cache
USER rabbitmq
