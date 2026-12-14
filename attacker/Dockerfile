# Attacker box — stays inside the student's isolated lab network only.
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    hping3 \
    iproute2 \
    procps \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Idles until the orchestrator execs the timed attack command into it.
CMD ["sleep", "infinity"]
