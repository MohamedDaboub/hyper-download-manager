# ==========================================
# Hyper Download Manager (HDM) Daemon & WebUI
# Multi-Architecture Dockerfile (amd64 / arm64)
# ==========================================

FROM rust:1.80-bullseye AS builder

WORKDIR /usr/src/hdm

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    pkg-config \
    libssl-dev \
    sqlite3 \
    && rm -rf /var/lib/apt/lists/*

# Copy Rust backend source
COPY src-tauri/Cargo.toml src-tauri/Cargo.lock ./
COPY src-tauri/src ./src

# Build optimized release binary in headless daemon mode
RUN cargo build --release --bin hyper-download-manager

# Production runtime container
FROM debian:bullseye-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libssl1.1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy compiled binary from builder
COPY --from=builder /usr/src/hdm/target/release/hyper-download-manager /app/hdm-daemon

# Create download and config directories
RUN mkdir -p /downloads /config && chmod -R 777 /downloads /config

# Default environment variables
ENV HDM_PORT=9654
ENV HDM_DOWNLOAD_DIR=/downloads
ENV HDM_CONFIG_DIR=/config

EXPOSE 9654

# Health check using the internal server health status endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://127.0.0.1:9654/health || exit 1

VOLUME ["/downloads", "/config"]

ENTRYPOINT ["/app/hdm-daemon"]
