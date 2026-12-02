FROM apache/kafka:4.4.0

USER root
RUN set -eu; \
    apk update && apk upgrade --no-cache; \
    rm -f /opt/kafka/libs/lz4-java-1.11.2.jar /opt/kafka/libs/snappy-java-1.1.10.7.jar; \
    wget -qO /opt/kafka/libs/lz4-java-1.11.4.jar \
      https://repo1.maven.org/maven2/at/yawk/lz4/lz4-java/1.11.4/lz4-java-1.11.4.jar; \
    echo "58c8e0b813960d2a248e050c353baea73139b48a2ffc55382d42c69707e17325  /opt/kafka/libs/lz4-java-1.11.4.jar" | sha256sum -c -; \
    wget -qO /opt/kafka/libs/snappy-java-1.1.10.9.jar \
      https://repo1.maven.org/maven2/org/xerial/snappy/snappy-java/1.1.10.9/snappy-java-1.1.10.9.jar; \
    echo "35228628442e4b9797681c7cbd3b26594f6da3379159dbd0cb07094ed3aece0d  /opt/kafka/libs/snappy-java-1.1.10.9.jar" | sha256sum -c -; \
    chmod 0644 /opt/kafka/libs/lz4-java-1.11.4.jar /opt/kafka/libs/snappy-java-1.1.10.9.jar; \
    mkdir -p /var/lib/kafka/data /tmp/kraft-combined-logs; \
    chown -R appuser:appuser /var/lib/kafka/data /tmp/kraft-combined-logs

USER appuser
