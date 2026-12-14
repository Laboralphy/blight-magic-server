import type { GameProcessManager } from '@blight/games';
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
        private readonly games: GameProcessManager,
        private readonly logger: Logger
    ) {}

    run(effects: Effect[]): void {
        for (const effect of effects) {
            this.perform(effect);
        }
    }

    private perform(effect: Effect): void {
        const { clients, chat, games, logger } = this;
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
            case 'game.spawn': {
                const { gameId, gameType, name } = effect;
                games.spawn({ id: gameId, type: gameType, name });
                return logger.info(`game ${gameId} spawned, pid ${games.pidOf(gameId)}`);
            }
            case 'game.addPlayer':
                return games.addPlayer(effect.gameId, effect.userId, effect.name);
            case 'game.removePlayer':
                return games.removePlayer(effect.gameId, effect.userId);
            case 'game.input':
                return games.sendInput(effect.gameId, effect.userId, effect.seq, effect.dir);
            case 'game.shutdown':
                void games.shutdown(effect.gameId);
                return;
            case 'log.info':
                return logger.info(effect.text);
            case 'log.error':
                return logger.error(effect.text);
        }
    }
}
