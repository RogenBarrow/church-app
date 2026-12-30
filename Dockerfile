# ──────────────────────────────────────────────────────────────
# The church app as a Docker image, in two stages:
#
#   1. build    installs everything (also the dev tools: Vite, Tailwind,
#               Svelte) and runs `pnpm build` → a Node server in build/
#   2. runtime  a clean image with only build/ and the packages the
#               server needs at runtime. The dev tools stay behind,
#               so the final image is much smaller.
#
# Usually started with docker compose (see compose.yaml), which also
# passes the values from .env.
# ──────────────────────────────────────────────────────────────

# ── 1. build ──
FROM node:24-alpine AS build
WORKDIR /app

# corepack installs exactly the pnpm version from "packageManager" in package.json
RUN corepack enable

# First only the files that list the packages. Docker caches every step:
# as long as these files don't change, the slow install is reused and only
# the steps after it run again when you change the code.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY . .

# The PUBLIC_ values are imported from $env/static/public, so SvelteKit
# writes them INTO the built code: they are needed now, at build time.
# (They are public anyway: the browser gets them too.)
# The secret key is NOT here: it's only given when the container runs.
ARG PUBLIC_SUPABASE_URL
ARG PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV PUBLIC_SUPABASE_URL=$PUBLIC_SUPABASE_URL \
    PUBLIC_SUPABASE_PUBLISHABLE_KEY=$PUBLIC_SUPABASE_PUBLISHABLE_KEY

RUN pnpm build

# ── 2. runtime ──
FROM node:24-alpine AS runtime
WORKDIR /app
RUN corepack enable

ENV NODE_ENV=production \
    PORT=3001

# Only the "dependencies" (Supabase); the devDependencies are already
# bundled into build/. --ignore-scripts: skip "prepare" (svelte-kit sync),
# which needs the dev tools that aren't installed here.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

COPY --from=build /app/build ./build

# Don't run as root: the node image has a user "node" for this
USER node

EXPOSE 3001
CMD ["node", "build"]
