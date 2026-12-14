# Target VM (containerized) — the "victim" machine students defend.
# Debian + nginx + the tools needed to see and block the flood from inside.
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx \
    iptables \
    net-tools \
    iproute2 \
    procps \
    tcpdump \
    && rm -rf /var/lib/apt/lists/*

EXPOSE 80

# Runs in the foreground so the container stays alive; iptables/tcpdump
# are run against this same container later via `docker exec`.
CMD ["nginx", "-g", "daemon off;"]
