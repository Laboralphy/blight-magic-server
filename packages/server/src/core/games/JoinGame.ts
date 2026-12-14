import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { gameRoom } from '../Rooms';
import type { ServerState } from '../ServerState';

/**
 * Routes a user to a game process, leaving its previous game if any
 */
export class JoinGame {
    constructor(private readonly state: ServerState) {}

    execute(userId: string, gameId: string): Effect[] {
        const { state } = this;
        const user = state.users.get(userId);
        if (!user) {
            throw DomainError.notFound('User', userId);
        }
        const game = state.runningGame(gameId);
        if (!game) {
            throw DomainError.notFound('Game', gameId);
        }
        const current = state.gameOf(userId);
        if (current === game) {
            throw DomainError.invalid(`You are already in game ${gameId}`);
        }
        const effects: Effect[] = [];
        if (current) {
            effects.push(
                ...state.removePlayer(userId),
                Effects.send(userId, {
                    type: 'game.left',
                    gameId: current.id,
                    reason: 'joined another game',
                })
            );
        }
        effects.push(
            ...state.addPlayer(game, user),
            Effects.send(userId, { type: 'game.joined', game: game.summary() }),
            { type: 'chat.join', userId, roomId: gameRoom(gameId) }
        );
        return effects;
    }
}
