# Blight Magic Server

npm-workspaces monorepo, TypeScript (pinned ~6.0: typescript-eslint does not support 7 yet), ESM,
packages consumed as TS source (no build step except the client). Children run through tsx.

## Commands

- `npm run dev`: server (tsx watch, :3000) + Vite client (:5173, proxies /ws and /api)
- `npm run check`: typecheck + eslint + prettier + vitest (all must pass)
- `npx vitest run --project server|games|protocol|client`

## Rules

- Java-like style: classes and interfaces, **one class per file, named after the file** (enforced
  for server by `packages/server/tests/architecture.test.ts`).
- Server = functional core + imperative shell. `src/core/` holds `ServerState` (mutable: users, games,
  who plays where) and the use cases. A use case takes the state (and other use cases) as constructor
  parameters, changes the state and **returns `Effect[]`** (data). It never does I/O, and imports only
  `core/` and `@blight/protocol`. `src/shell/` (sockets, HTTP, txat chat, child processes) performs the
  effects in `EffectRunner`. No DI container: `Core` wires the use cases, `shell/Application` wires the rest.
- Use cases report expected failures by throwing `DomainError` (code + message) **before changing the
  state**. `ClientConnection` maps them to `system.error` / `auth.error`.
- Game rules (one game per player, close when empty, visible only when running, `maxGames`) live in the
  core. `@blight/games`' `GameProcessManager` only drives processes: spawn, relay, shut down.
- Wire messages are defined only in `@blight/protocol`. Client→main messages are zod-validated in
  `ClientConnection`, main→child messages in `ParentChannel`. Child→main messages are trusted and not
  validated (hot path).
- Gateway relay: clients only ever connect to main. Chat (txat) lives only in main.
- Prettier: 4 spaces, single quotes, width 100.
