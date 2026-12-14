import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';
import type { JoinGame } from './JoinGame';

/**
 * A game process said it is ready : the game becomes visible, and its creator joins it.
 * If the creator is gone in the meantime, the game closes right away.
 */
export class HandleGameReady {
    constructor(
        private readonly state: ServerState,
        private readonly joinGame: JoinGame
    ) {}

    execute(gameId: string): Effect[] {
        const { state, joinGame } = this;
        const game = state.games.get(gameId);
        if (game?.status !== 'starting') {
            return [];
        }
        game.status = 'running';
        const started = Effects.log(`game ${game.id} "${game.name}" (${game.type}) started`);
        if (!state.users.has(game.creatorId)) {
            return [started, ...state.closeIfEmpty(game)];
        }
        return [
            started,
            ...joinGame.execute(game.creatorId, game.id),
            Effects.info(game.creatorId, `Game ${game.id} "${game.name}" created.`),
        ];
    }
}
