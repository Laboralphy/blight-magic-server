# Blight Magic Server

npm-workspaces monorepo, TypeScript (pinned ~6.0: typescript-eslint does not support 7 yet), ESM,
packages consumed as TS source (no build step except the client). Children run through tsx.

## Commands

- `npm run dev`: server (tsx watch, :3000) + Vite client (:5173, proxies /ws and /api)
- `npm run check`: typecheck + eslint + prettier + vitest (all must pass)
- `npx vitest run --project server|zones|protocol|client`

## Rules

- Java-like style: classes and interfaces, **one class per file, named after the file** (enforced
  for server by `packages/server/tests/architecture.test.ts`).
- Server = functional core + imperative shell. `src/core/` holds `ServerState` (mutable: users, zone
  instances, who is where) and the use cases. A use case takes the state (and other use cases) as constructor
  parameters, changes the state and **returns `Effect[]`** (data). It never does I/O, and imports only
  `core/` and `@blight/protocol`. `src/shell/` (sockets, HTTP, txat chat, child processes) performs the
  effects in `EffectRunner`. No DI container: `Core` wires the use cases, `shell/Application` wires the rest.
- Use cases report expected failures by throwing `DomainError` (code + message) **before changing the
  state**. `ClientConnection` maps them to `system.error` / `auth.error`.
- Zone rules live in the core: a player is in one zone instance, placed at connection by `PlacePlayer`
  (today: the persistent entry zone, opened at boot and reopened if it crashes). Instances close when
  empty and are visible only when running; `maxZones` caps them. `@blight/zones`' `ZoneProcessManager`
  only drives processes: spawn, relay, shut down.
- Wire messages are defined in `@blight/protocol` (envelopes, IPC, the `ZoneContract` shape), except each
  zone's own events, which live with the zone (see Zones). Client→main messages are zod-validated in
  `ClientConnection`, main→child messages in `ParentChannel`. Child→main messages are trusted and not
  validated (hot path).
- Zones (`@blight/zones`): one server = one game = one client. A zone (`IZone`) is a controller class
  for one piece of game logic. It gets a `ZoneApi<Contract>` in its constructor, declares handlers in
  `init()`, and emits through methods. Each zone instance runs in its own child process (`ZoneRuntime`).
  Zones never persist: they receive and export player data. A zone's contract (event names + zod schemas)
  and data types live with it, in `packages/zones/src/zones/<type>/protocol/`, exported by `protocol.ts`.
  The client imports them as `@blight/zones/<type>/protocol`, the only part of `@blight/zones` it may
  import; a `protocol/` folder imports only zod, `@blight/protocol` and its own files (browser-safe).
  Both rules are enforced by architecture tests. Client event payloads
  are validated in the zone process (`ZoneHost`). Zone types are registered by hand in
  `packages/zones/src/zones/index.ts`. The client has one view and store per zone type in
  `packages/client/src/zones/<type>/`, picked from the type of `zone.entered`.
- Code shared by several zones lives in `packages/zones/src/mechanics/` (`Level`: walls and movement, over
  `@laboralphy/raycaster386`). A mechanic changes its own state and returns what happened; it knows no
  zone, `ZoneApi` or contract (enforced by an architecture test). Zones compose mechanics, they do not
  inherit from them. Code goes there if clearly generic, or once a second zone needs it.
- Gateway relay: clients only ever connect to main. Chat (txat) lives only in main, kept minimal.
- Prettier: 4 spaces, single quotes, width 100.
