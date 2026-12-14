import type { ChildToParent } from '@blight/protocol';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { gameRoom } from '../Rooms';
import type { ServerState } from '../ServerState';
import type { HandleGameReady } from './HandleGameReady';

/**
 * Delivers what a game process says : messages to its players, announcements to its chat room.
 * Its `ready` message makes the game visible.
 */
export class RelayGameOutput {
    constructor(
        private readonly state: ServerState,
        private readonly handleGameReady: HandleGameReady
    ) {}

    execute(gameId: string, message: ChildToParent): Effect[] {
        switch (message.type) {
            case 'send':
                return [Effects.send(message.userId, message.message)];
            case 'broadcast': {
                const game = this.state.games.get(gameId);
                return game
                    ? [
                          {
                              type: 'client.sendMany',
                              userIds: game.playerIds(),
                              message: message.message,
                          },
                      ]
                    : [];
            }
            case 'chat.post': {
                const game = this.state.games.get(gameId);
                return [
                    {
                        type: 'chat.announce',
                        roomId: gameRoom(gameId),
                        author: game?.name ?? `game ${gameId}`,
                        text: message.text,
                    },
                ];
            }
            case 'error':
                return [Effects.logError(`game ${gameId}: ${message.text}`)];
            case 'ready':
                return this.handleGameReady.execute(gameId);
        }
    }
}
