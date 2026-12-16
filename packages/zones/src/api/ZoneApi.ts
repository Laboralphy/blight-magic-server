import type {
    ClientEventName,
    ClientEventPayload,
    ServerEventName,
    ServerEventPayload,
    ZoneContract,
} from '@blight/protocol';
import type { ZonePlayer } from './ZonePlayer';

/**
 * Everything a zone can do towards the outside world, typed by its contract.
 * In a zone process it is backed by the IPC channel to the main process ; tests can fake it.
 */
export interface ZoneApi<C extends ZoneContract> {
    /** id of this zone instance */
    readonly zoneId: string;
    /**
     * Listen to a client event. The payload is validated against the contract before the handler
     * runs : an invalid one is refused with a `system.error` to its sender.
     */
    on<E extends ClientEventName<C>>(
        event: E,
        handler: (player: ZonePlayer, payload: ClientEventPayload<C, E>) => void
    ): void;
    /** send an event to one player */
    emitTo<E extends ServerEventName<C>>(
        userId: string,
        event: E,
        payload: ServerEventPayload<C, E>
    ): void;
    /** send an event to every player of this zone instance */
    broadcast<E extends ServerEventName<C>>(event: E, payload: ServerEventPayload<C, E>): void;
    /** post a line on this instance's chat room */
    postChat(text: string): void;
}
