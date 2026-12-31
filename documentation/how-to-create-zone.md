# How to create a new zone

This documentation is aimed at providing information for the user to create new features to the project.

In the examples below, the new zone type is called `dungeon` (class prefix `Dungeon`). Replace it with
your own name: `<type>` is the lowercase type name, `<Name>` the PascalCase class prefix.

## What is a `zone`

A Zone is an instance that accepts several client connections, and applies its own rules of interaction between them.
A client will be at most connected to only one Zone.
Zone and main process will exchange data so a client progressing in a zone will not lose progression while switching between zones. The detail of such data processing is still Work in progress.

Vocabulary:

- a **zone type** (`dot`, `dungeon`…) is the code: a contract, a zone class, a client view;
- a **zone instance** is one running copy of a type, with its own players and state, in its **own child
  process**. `/create dungeon crypt` opens an instance of the `dungeon` type named "crypt".

The main process never looks inside a zone's events: it only knows which instance each player is in, and
forwards `zone.event` messages between the client and that instance's process.

## Where are the critical folder to know

To create a new Zone you must create new folders somewhere in the project hierarchy.

```
packages/zones/src/zones/
├── index.ts                    ← zone registry: one line per zone type
└── <type>/                     ← server side of the zone (runs in the zone process)
    ├── <Name>Zone.ts           ← the zone class
    ├── …                       ← its dependencies (players, rules…)
    └── protocol/               ← what the zone and the client agree on (shared with the browser)
        ├── <Name>Contract.ts
        ├── <Name>State.ts …    ← zod schemas and types of the data
        └── protocol.ts         ← exports everything in the folder

packages/client/src/
└── zones/
    ├── clientZones.ts          ← client registry: one line per zone type
    ├── IZoneStore.ts           ← what every zone store must offer
    └── <type>/                 ← client side of the zone
        ├── <type>Store.ts      ← Pinia store: state received, events sent
        └── <Name>View.vue      ← the view
```

Nothing changes in `packages/server` nor in `packages/protocol`.

The fastest way to start is to copy `dot` (server side and client side) and rename. Every place where a
name must change is listed below.

## Creating server side Zone

### The protocol

Folder: `packages/zones/src/zones/<type>/protocol/`

- [ ] **`<Name>Contract.ts`**: the event names, and a zod schema for each payload.

    ```ts
    export const DungeonContract = {
        type: 'dungeon', // unique in the game: this is the name used by /create
        clientEvents: {
            // client → zone: validated in the zone process before reaching a handler
            move: z.object({ seq: z.number().int().nonnegative(), dir: DirectionSchema }),
        },
        serverEvents: {
            // zone → client: typed, not validated
            state: DungeonStateSchema,
        },
    } satisfies ZoneContract;
    ```

    - `type` **must be unique**: a copied contract still saying `'dot'` makes the server refuse to start
      (`zone type "dot" is registered twice`).
    - Keep `satisfies ZoneContract` (not `: ZoneContract`): it keeps the event names literal, so the zone
      and the client get compile errors on a wrong event name or payload.
- [ ] **Schemas and types** of the data (`<Name>State.ts`…): one zod schema per structure, and its type
  with `z.infer`.
- [ ] **`protocol.ts`**: re-exports every file of the folder. It is the only entry point: the client
  imports `@blight/zones/<type>/protocol`, the zone imports `./protocol/protocol`.
- [ ] **Browser-safe**: files in `protocol/` import only `zod`, `@blight/protocol` and their own folder
  (they end up in the client bundle). `packages/zones/tests/architecture.test.ts` checks it.

### The Zone main class

File: `packages/zones/src/zones/<type>/<Name>Zone.ts`, implementing `IZone`.

```ts
export class DungeonZone implements IZone {
    readonly tickRate = 20; // update() calls per second, 0 for a zone driven by events only

    constructor(private readonly api: ZoneApi<typeof DungeonContract>) {}

    init(): void {
        // declare the client events handled: called once, before any player joins
        this.api.on('move', (player, { seq, dir }) => this.handleMove(player, seq, dir));
    }

    onPlayerJoin(player: ZonePlayer): void { … }
    onPlayerLeave(player: ZonePlayer): void { … }

    update(dt: number): void {
        // dt: milliseconds since the previous update
        // … then emit: this.api.broadcast('state', this.snapshot());
    }
}
```

What the zone can do, through `this.api` (`ZoneApi`):

| Method | Effect |
|---|---|
| `api.on(event, (player, payload) => …)` | handle a client event; the payload is already validated |
| `api.emitTo(userId, event, payload)` | send an event to one player |
| `api.broadcast(event, payload)` | send an event to every player of this instance |
| `api.postChat(text)` | post a line in this instance's chat room |
| `api.zoneId` | id of this instance |

Behaviour to know:

- an invalid payload or an unknown event never reaches a handler: the sender gets a `system.error`;
- an exception in a handler is logged, and the zone goes on;
- an exception in `update()` crashes the instance: its players are sent back to the entry zone;
- a zone never persists anything.

- [ ] **Register the zone type**: add one line to `packages/zones/src/zones/index.ts`.

    ```ts
    new ZoneDefinition(DungeonContract, (api) => new DungeonZone(api)),
    ```

    Without it, `/create dungeon …` answers `Unknown zone type "dungeon"`. With it, the server side is
    done: the main process and the zone processes learn the zone types from this registry.
- [ ] Do **not** export the zone from `packages/zones/src/index.ts`: nothing needs it, and copied class
  names would clash there.

### The Zone dependencies, if any.

Do not write huge classes with multiple responsibilities. Split your classes into several layers of responsibility.

- Put them in `packages/zones/src/zones/<type>/` (for example `DotPlayer.ts` for `dot`): one class per
  file, named after the file.
- Code outside `protocol/` runs only in the zone process: it may use Node, but the client must never
  import it.
- Data types the client needs go in `protocol/`, not here.
- Look in `packages/zones/src/mechanics/` first: it holds the pieces any zone can use, such as `Level`
  (walls and movement). See `ExplorationZone` for an example. A mechanic must not import a zone, `ZoneApi`
  or a contract.

## Creating client side zone

Folder: `packages/client/src/zones/<type>/`

- [ ] **Store** (`<type>Store.ts`): the state received from the zone, and the functions sending events.

    ```ts
    export const useDungeonStore = defineStore('dungeon', () => { … });
    ```

    - The store id (`'dungeon'`) **must be unique**. Two stores with the same id silently share one
      instance: a copied store still saying `'dot'` breaks both zones without any error.
    - Name the function after the zone (`useDungeonStore`), not `useDotStore`.
    - It must match `IZoneStore` (`zones/IZoneStore.ts`): `eventReceived(zoneId, event, payload)`,
      called for every event of the zone, and `reset()`, called when the player enters another zone or
      the connection closes. Nothing to declare: having both functions is enough, and the registry line
      below does not compile otherwise.
    - Events are sent with `socket.send({ type: 'zone.event', event: 'move', payload })`. Type the payload
      with `ClientEventPayload<typeof DungeonContract, 'move'>`.
- [ ] **View** (`<Name>View.vue`, `DotCanvas.vue` for `dot`): reads the store, calls its functions. Use
  `<style scoped>`.
- [ ] **Imports**: every protocol import in the folder must come from `@blight/zones/<type>/protocol`.
  After a copy, check that none still points to `@blight/zones/dot/protocol`: it compiles while the two
  protocols are identical, and breaks silently once they differ.
- [ ] The client may import nothing else from `@blight/zones` (`packages/client/tests/architecture.test.ts`
  checks it).

### How to wire the new interaction between the client and the new Zone

One file: `packages/client/src/zones/clientZones.ts`.

- [ ] **Import** the contract, the view and the store:
    ```ts
    import { DungeonContract } from '@blight/zones/dungeon/protocol';
    import DungeonView from './dungeon/DungeonView.vue';
    import { useDungeonStore } from './dungeon/dungeonStore';
    ```
- [ ] **Add one line** to `clientZones`:
    ```ts
    { type: DungeonContract.type, view: DungeonView, useStore: useDungeonStore },
    ```
    Give the store **function** (`useDungeonStore`), not the store (`useDungeonStore()`): a Pinia store
    can only be created once Pinia is installed, and `main.ts` calls the function at that moment.

That's all. From this list:

- `main.ts` builds the stores and gives them to `ServerEventDispatcher` as a `Map` by zone type;
- the dispatcher sends each `zone.event` to the store of the current zone's type, and resets every store
  when the player changes zone or the connection closes;
- `MainView.vue` shows the view of the current zone's type with `<component :is>`.

None of these files changes when a zone is added. `tests/ServerEventDispatcher.test.ts` builds its own
`Map` (`new Map<string, IZoneStore>([...])`) and does not need the new zone either. It doesn't import
`clientZones.ts`, because the client tests cannot load `.vue` files.

### Tests and checking

- [ ] Tests for the zone in `packages/zones/tests/` (copy `DotZone.test.ts`: it drives the zone through
  its real runtime, so events go through the contract validation).
- [ ] `npm run check`: typecheck, lint, format and every test, the architecture rules included.
- [ ] `npm run dev`, log in, type `/create <type> <name>`. The chat shows
  `You entered zone N « <name> » (<type>)` and the view appears.

### When something goes wrong

| Symptom | Missing |
|---|---|
| server refuses to start: `zone type "dot" is registered twice` | `type` not changed in the copied contract |
| `/create <type> …` answers `Unknown zone type` | registry line in `packages/zones/src/zones/index.ts` |
| `This client cannot show zones of type "<type>" yet.` | line in `packages/client/src/zones/clientZones.ts` |
| typecheck error on the `clientZones.ts` line, about `useStore` | the store lacks `eventReceived` or `reset`, or `useDungeonStore()` given instead of `useDungeonStore` |
| typecheck error on a `@blight/zones/...` import | path not of the form `@blight/zones/<type>/protocol` |
| the view appears but never updates | two stores sharing the same id, or `eventReceived` ignoring the event |
| the wrong view appears, or a view never updates | a copied line in `clientZones.ts` still says `DotContract.type`: the same type is listed twice (the view comes from the first line, the store from the last) |
