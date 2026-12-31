FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@10.15.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

# NEXT_PUBLIC_* 는 빌드할 때 화면 코드에 박힌다. 값을 바꾸면 이미지를 다시 만들어야 한다.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_KAKAO_MAP_KEY
ARG NEXT_PUBLIC_MIXPANEL_TOKEN
ARG NEXT_PUBLIC_MIXPANEL_AUTOCAPTURE
# VERCEL_ENV 는 GA 태그, NEXT_PUBLIC_VERCEL_ENV 는 Sentry 환경 구분에 쓰인다.
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_STANDALONE=1 VERCEL_ENV=production NEXT_PUBLIC_VERCEL_ENV=production
# 소스맵 업로드용 토큰. 이미지에 남지 않게 secret 으로만 넘긴다. 없으면 업로드만 건너뛴다.
RUN --mount=type=secret,id=sentry_auth_token \
  SENTRY_AUTH_TOKEN="$(cat /run/secrets/sentry_auth_token 2>/dev/null || true)" pnpm build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 VERCEL_ENV=production
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
