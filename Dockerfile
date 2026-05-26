FROM node:20-alpine

WORKDIR /app

# Install deps
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

# Copy source
COPY index.js ./
COPY src ./src
COPY public ./public

# Persistent data dir for paired certificates and devices
RUN mkdir -p /app/data
VOLUME /app/data

ENV PORT=3000
EXPOSE 3000

# IMPORTANT: for mDNS to discover TVs on the LAN, run with --network=host (Linux)
# Otherwise you'll need to use the manual "Add TV" button.

CMD ["node", "index.js"]
