import type { z } from 'zod';

/**
 * Payload schemas of the events one side may send, by event name
 */
export type ZoneEventSchemas = Record<string, z.ZodType>;

/**
 * What a zone type and the client agree on : the events each side may send, and their payload.
 * One contract per zone type, declared with `satisfies ZoneContract` so event names stay literal.
 */
export interface ZoneContract {
    /** zone type name, unique in the game */
    readonly type: string;
    /** client → zone : validated in the zone process before reaching a handler */
    readonly clientEvents: ZoneEventSchemas;
    /** zone → client : typed, not validated (hot path) */
    readonly serverEvents: ZoneEventSchemas;
}

export type ClientEventName<C extends ZoneContract> = keyof C['clientEvents'] & string;

export type ClientEventPayload<C extends ZoneContract, E extends ClientEventName<C>> = z.output<
    C['clientEvents'][E]
>;

export type ServerEventName<C extends ZoneContract> = keyof C['serverEvents'] & string;

export type ServerEventPayload<C extends ZoneContract, E extends ServerEventName<C>> = z.input<
    C['serverEvents'][E]
>;
