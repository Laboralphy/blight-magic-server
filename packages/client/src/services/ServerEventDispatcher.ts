import type { ServerMessage } from '@blight/protocol';
import type { SocketStatus } from './SocketClient';
import type { useSessionStore } from '../stores/sessionStore';
import type { useChatStore } from '../stores/chatStore';
import type { useZoneStore } from '../stores/zoneStore';

import { DotContract } from '@blight/zones/dot/protocol';
import type { useDotStore } from '../zones/dot/dotStore';

import { DotV2Contract } from '@blight/zones/dotv2/protocol';
import type { useDotV2Store } from '../zones/dotv2/dotv2Store';

/**
 * The part of SocketClient the dispatcher listens to
 */
export interface IServerEventSource {
    on<T extends ServerMessage['type']>(
        type: T,
        handler: (message: Extract<ServerMessage, { type: T }>) => void
    ): void;
    onStatus(listener: (status: SocketStatus) => void): void;
}

type ServerEventDispatcherOptions = {
    session: ReturnType<typeof useSessionStore>;
    chat: ReturnType<typeof useChatStore>;
    zone: ReturnType<typeof useZoneStore>;
    dot: ReturnType<typeof useDotStore>;
    dotv2: ReturnType<typeof useDotV2Store>;
};

/**
 * Routes every server message to the store that owns the matching state
 */
export class ServerEventDispatcher {
    constructor(private readonly options: ServerEventDispatcherOptions) {}

    bind(source: IServerEventSource): void {
        const { session, chat, zone } = this.options;
        source.onStatus((status) => {
            session.statusChanged(status);
            if (status === 'closed') {
                zone.reset();
                this.resetZoneViews();
            }
        });
        source.on('auth.welcome', (m) => {
            chat.clear();
            session.welcomed(m.userId, m.name);
        });
        source.on('auth.error', (m) => session.rejected(m.reason));
        source.on('chat.message', (m) =>
            chat.message(m.channel, m.from.name, m.from.color, m.text)
        );
        source.on('chat.channel', (m) => chat.enteredChannel(m.channel));
        source.on('chat.presence', (m) =>
            chat.info(`${m.name} ${m.event === 'joined' ? 'joined' : 'left'} #${m.channel}`)
        );
        source.on('system.info', (m) => chat.info(m.text));
        source.on('system.error', (m) => chat.error(m.text));
        source.on('zone.entered', (m) => {
            zone.entered(m.zone);
            this.resetZoneViews();
            chat.info(`You entered zone ${m.zone.id} « ${m.zone.name} » (${m.zone.type})`);
        });
        source.on('zone.left', (m) => {
            zone.left(m.zoneId);
            chat.info(`You left zone ${m.zoneId} (${m.reason})`);
        });
        source.on('zone.event', (m) => {
            const current = zone.current;
            // one store per zone type : add a case for each new zone type the client can show
            if (!current) {
                return;
            }
            if (current.type === DotContract.type) {
                this.options.dot.eventReceived(current.id, m.event, m.payload);
            } else if (current.type === DotV2Contract.type) {
                this.options.dotv2.eventReceived(current.id, m.event, m.payload);
            }
        });
    }

    private resetZoneViews(): void {
        this.options.dot.reset();
        this.options.dotv2.reset();
    }
}
