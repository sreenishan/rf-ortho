# RF Health Ortho — production image.
#
#   docker build -t rf-ortho .                     # app (standalone Next.js server)
#   docker build -t rf-ortho-tools --target tools .  # migrations, backups, scheduled jobs
#
# See DEPLOYMENT.md for the full runbook (Mumbai region, secrets, cron, backups).

ARG NODE_VERSION=24

# ── Dependencies (incl. dev: Prisma CLI, tsx for scripts) ──
FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

# ── Build the standalone server ──
FROM deps AS build
COPY . .
ENV BUILD_STANDALONE=1
RUN npx prisma generate && npm run build

# ── Tools image: prisma migrate deploy, npm run backup / restore / job:reminders ──
FROM build AS tools
ENV NODE_ENV=production
CMD ["npx", "prisma", "migrate", "deploy"]

# ── Runtime ──
FROM node:${NODE_VERSION}-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/content ./content

# Headless Chromium for server-side PDFs (prescriptions, consents, handouts), with its system libraries and fonts.
# Uses the playwright-core version bundled with the app so browser and library always match.
RUN node node_modules/playwright-core/cli.js install --with-deps chromium-headless-shell \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /app/storage && chown -R node:node /app/storage /ms-playwright

# Licensed questionnaire text (content/instruments/*.json) is mounted at runtime, never baked into the image.
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
