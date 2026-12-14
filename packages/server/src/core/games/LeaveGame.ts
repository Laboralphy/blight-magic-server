import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { LOBBY_ROOM } from '../Rooms';
import type { ServerState } from '../ServerState';

/**
 * Takes a user out of its game and sends it back to the lobby
 */
export class LeaveGame {
    constructor(private readonly state: ServerState) {}

    execute(userId: string): Effect[] {
        const { state } = this;
        const game = state.gameOf(userId);
        if (!game) {
            throw DomainError.invalid('You are not in a game');
        }
        return [
            ...state.removePlayer(userId),
            Effects.send(userId, { type: 'game.left', gameId: game.id, reason: 'left' }),
            { type: 'chat.join', userId, roomId: LOBBY_ROOM },
        ];
    }
}
