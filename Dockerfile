# Handoff on Railway: the Next.js app and three Fiber testnet nodes (buyer, hub, vendor) in one container.
# The nodes' RPC listens on 127.0.0.1 only; nothing but the web app is reachable from outside.
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gnupg jq build-essential python3 \
 && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Public values baked into the pages at build time (set them as Railway variables).
ARG NEXT_PUBLIC_DEMO_VIDEO_URL
ARG NEXT_PUBLIC_DEMO_CHAPTERS
ARG NEXT_PUBLIC_GITHUB_URL
ARG NEXT_PUBLIC_X_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && chmod +x bin/fnn deploy/start.sh && bin/fnn --version

CMD ["deploy/start.sh"]
