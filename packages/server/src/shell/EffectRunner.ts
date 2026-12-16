import type { ZoneProcessManager } from '@blight/zones';
import type { Effect } from '../core/Effect';
import type { ConnectionRegistry } from './ConnectionRegistry';
import type { Logger } from './Logger';
import type { TxatChatService } from './TxatChatService';

/**
 * Performs, in order, the effects returned by the core : the only place where they meet I/O
 */
export class EffectRunner {
    constructor(
        private readonly clients: ConnectionRegistry,
        private readonly chat: TxatChatService,
        private readonly zones: ZoneProcessManager,
        private readonly logger: Logger
    ) {}

    run(effects: Effect[]): void {
        for (const effect of effects) {
            this.perform(effect);
        }
    }

    private perform(effect: Effect): void {
        const { clients, chat, zones, logger } = this;
        switch (effect.type) {
            case 'client.send':
                return clients.send(effect.userId, effect.message);
            case 'client.sendMany':
                return clients.sendMany(effect.userIds, effect.message);
            case 'chat.register':
                return chat.registerUser(effect.userId, effect.name);
            case 'chat.unregister':
                return chat.unregisterUser(effect.userId);
            case 'chat.join':
                return chat.joinRoom(effect.userId, effect.roomId);
            case 'chat.announce':
                return chat.announce(effect.roomId, effect.author, effect.text);
            case 'chat.closeRoom':
                return chat.closeRoom(effect.roomId);
            case 'zone.spawn': {
                const { zoneId, zoneType, name } = effect;
                zones.spawn({ id: zoneId, type: zoneType, name });
                return logger.info(`zone ${zoneId} spawned, pid ${zones.pidOf(zoneId)}`);
            }
            case 'zone.addPlayer':
                return zones.addPlayer(effect.zoneId, effect.userId, effect.name);
            case 'zone.removePlayer':
                return zones.removePlayer(effect.zoneId, effect.userId);
            case 'zone.event':
                return zones.sendEvent(effect.zoneId, effect.userId, effect.event, effect.payload);
            case 'zone.shutdown':
                void zones.shutdown(effect.zoneId);
                return;
            case 'log.info':
                return logger.info(effect.text);
            case 'log.error':
                return logger.error(effect.text);
        }
    }
}
