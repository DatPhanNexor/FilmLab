FROM golang:1.26-bookworm AS gosu-builder
RUN CGO_ENABLED=0 go install github.com/tianon/gosu@1.17

FROM pgvector/pgvector:pg16
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
COPY --from=gosu-builder /go/bin/gosu /usr/local/bin/gosu
RUN chmod +x /usr/local/bin/gosu && \
    gosu nobody true && \
    mkdir -p /var/lib/postgresql/data /var/run/postgresql && \
    chown -R postgres:postgres /var/lib/postgresql /var/run/postgresql
USER postgres
