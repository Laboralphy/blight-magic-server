# Client code elegance: ideas

Status: **proposals only, nothing implemented**. Each idea lists what it saves and what it adds, so it
can be weighed against the cognitive cost. Before implementing one: a short design note, then a small
slice.

Context (2026-12-16): adding a zone type means, on the client, a store, a view, and wiring in 4 places
(`ServerEventDispatcher.ts`, `main.ts`, `MainView.vue`, the dispatcher test). See
`how-to-create-zone.md`. The `dot` and `dotv2` stores look identical today only because `dotv2` is a
fresh copy: their function bodies are expected to diverge.

## Summary

| # | Idea | Saves | Adds | Advice |
|---|---|---|---|---|
| 1 | `IZoneStore` interface | store imports and `ReturnType<…>` types in the dispatcher | one small file, no mechanism | do first |
| 2 | `zoneEventRouter` helper | the hand-written `if (event === …)` and the `as` casts | one generic helper to read once | later, if casts bother |
| 3 | `sendZoneEvent` helper | the typed payload variable + `socket.send` boilerplate | one small generic helper | with 2 |
| 4 | client zone registry | 4 wiring places → 1 line per zone | a list looped over, `<component :is>` | when zones multiply (~10) |
| 5 | zone copy script | renaming mistakes after a copy | a tool to maintain; code unchanged | optional |
| ✗ | base "zone store" factory | state + `reset` per store | a layer over Pinia, a shape that won't fit every zone | avoid |

## 1. `IZoneStore`: share the shape, not the bodies

What the dispatcher needs from a zone store is a contract: "can receive an event, can be reset".

```ts
// packages/client/src/zones/IZoneStore.ts
/**
 * What the dispatcher needs from the store of any zone type
 */
export interface IZoneStore {
    eventReceived(zoneId: string, event: string, payload: unknown): void;
    reset(): void;
}
```

- The existing stores already match it: nothing to change in them.
- `ServerEventDispatcherOptions` fields become `dot: IZoneStore`, `dotv2: IZoneStore`; the dispatcher no
  longer imports the store files.
- It is the base needed for idea 4 (`{ contract, view, store: IZoneStore }`).

Why not share the bodies: `eventReceived` decides which events matter and what they change, `reset`
clears that zone's own state (dot also resets `nextSeq`). Both belong to each zone.

## 2. `zoneEventRouter`: route the zone's events inside a store

Routes the events the zone sends to the client (the contract's `serverEvents`) to one handler per event
name, with the payload type inferred from the contract.

There are two routing levels:

```
server message { type: 'zone.event', event: 'state', payload }
   │
   ▼
ServerEventDispatcher          level 1: picks the STORE, by the current zone's type
   → dotStore.eventReceived(zoneId, 'state', payload)
   │
   ▼
zoneEventRouter (in the store) level 2: picks the HANDLER, by event name
   → handlers.state(zoneId, payload)   ← payload typed as DotState
```

Today (in `dotStore.ts`):

```ts
function eventReceived(zoneId: string, event: string, payload: unknown): void {
    if (event === 'state' && (payload as DotState).zoneId === zoneId) {
        state.value = payload as DotState;
    }
}
```

With the router:

```ts
const eventReceived = zoneEventRouter(DotContract, {
    state: (zoneId, payload) => {
        if (payload.zoneId === zoneId) {
            state.value = payload;
        }
    },
});
```

- No casts; a misspelled event name or a wrong payload use is a compile error.
- An event with no handler is ignored, as the `if` does today.
- Limit: it **types** the payload, it does not validate it (zone → client events are not validated, by
  project rule). As trustworthy as today's cast, without writing it.
- Cost: one generic helper (`ServerEventName<C>` / `ServerEventPayload<C, E>` from `@blight/protocol`)
  to read once.

## 3. `sendZoneEvent`: the other direction

Today:

```ts
const payload: ClientEventPayload<typeof DotContract, 'move'> = { seq: nextSeq++, dir };
socket.send({ type: 'zone.event', event: 'move', payload });
```

With the helper:

```ts
sendZoneEvent(DotContract, 'move', { seq: nextSeq++, dir }); // wrong name or payload = compile error
```

- Uses the contract's `clientEvents` (`ClientEventName<C>` / `ClientEventPayload<C, E>`).
- The contract is passed only for its type (a type-only import would not be enough, it must be a value
  import; it is browser-safe).

## 4. Client zone registry

One file listing the zone types the client can show:

```ts
// packages/client/src/zones/clientZones.ts (sketch)
export const clientZones = [
    { contract: DotContract, view: DotCanvas, store: useDotStore },
    { contract: DotV2Contract, view: DotV2Canvas, store: useDotV2Store },
];
```

- The dispatcher finds the store by `contract.type` instead of an `else if` chain, and resets them all
  in a loop.
- `MainView.vue` shows `<component :is="…view">` instead of the `v-if` / `v-else-if` chain.
- `main.ts` and the dispatcher test no longer change when a zone is added.
- Adding a zone on the client: 1 line instead of 4 places.
- Costs: a new concept (a list the code loops over), and some mistakes surface at runtime instead of
  compile time (e.g. a forgotten line shows "cannot show zones of type …").
- Needs idea 1 for typing.
- Worth it when zone types multiply (~10), or when the checklist keeps being forgotten.

## 5. Zone copy script

A script that copies `dot` to `<type>` on both sides and renames the `type`, the store id, the class
and function names, and the protocol import paths.

- Prevents the silent mistakes: a duplicated store id, a leftover `@blight/zones/dot/protocol` import.
- The code itself does not change; the wiring stays to do by hand (or the script prints the checklist).
- Cost: a tool to maintain.

## ✗ Avoid: a base "zone store" factory

A `defineZoneStore(id, contract, …)` that would create the state and `reset` for every store. It hides
Pinia's `defineStore` behind a home-made layer, and dot's `nextSeq` already shows that one shape does
not fit every zone.

## Suggested order

1. `IZoneStore` (almost free).
2. `zoneEventRouter` + `sendZoneEvent`, if the casts and payload types start to bother.
3. Client zone registry, when the number of zone types makes the 4-place wiring tedious.
