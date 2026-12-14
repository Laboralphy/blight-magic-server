import type {
    ClientEventName,
    ClientEventPayload,
    ServerEventName,
    ServerEventPayload,
    ZoneContract,
} from '@blight/protocol';
import type { ZoneApi } from '../api/ZoneApi';
import type { ZonePlayer } from '../api/ZonePlayer';
import type { IParentChannel } from './IParentChannel';

type Handler = (player: ZonePlayer, payload: unknown) => void;

/**
 * The ZoneApi of a zone process : handlers by event, and emitters over the IPC channel
 */
export class ZoneHost<C extends ZoneContract> implements ZoneApi<C> {
    private readonly handlers = new Map<string, Handler>();

    constructor(
        readonly zoneId: string,
        private readonly contract: C,
        private readonly channel: IParentChannel
    ) {}

    on<E extends ClientEventName<C>>(
        event: E,
        handler: (player: ZonePlayer, payload: ClientEventPayload<C, E>) => void
    ): void {
        if (!Object.hasOwn(this.contract.clientEvents, event)) {
            throw new Error(`zone ${this.contract.type}: "${event}" is not a client event`);
        }
        if (this.handlers.has(event)) {
            throw new Error(`zone ${this.contract.type}: "${event}" already has a handler`);
        }
        this.handlers.set(event, handler as Handler);
    }

    emitTo<E extends ServerEventName<C>>(
        userId: string,
        event: E,
        payload: ServerEventPayload<C, E>
    ): void {
        this.channel.post({
            type: 'send',
            userId,
            message: { type: 'zone.event', event, payload },
        });
    }

    broadcast<E extends ServerEventName<C>>(event: E, payload: ServerEventPayload<C, E>): void {
        this.channel.post({ type: 'broadcast', message: { type: 'zone.event', event, payload } });
    }

    postChat(text: string): void {
        this.channel.post({ type: 'chat.post', text });
    }

    /**
     * Validate a client event against the contract, then run its handler
     * @returns why the event was refused, if it was
     */
    dispatch(player: ZonePlayer, event: string, payload: unknown): string | undefined {
        const handler = this.handlers.get(event);
        const schema = Object.hasOwn(this.contract.clientEvents, event)
            ? this.contract.clientEvents[event]
            : undefined;
        if (!handler || !schema) {
            return `Unknown event "${event}"`;
        }
        const parsed = schema.safeParse(payload);
        if (!parsed.success) {
            const details = parsed.error.issues
                .map((issue) => `${issue.path.join('.') || 'payload'}: ${issue.message}`)
                .join('; ');
            return `Invalid "${event}": ${details}`;
        }
        handler(player, parsed.data);
        return undefined;
    }
}
