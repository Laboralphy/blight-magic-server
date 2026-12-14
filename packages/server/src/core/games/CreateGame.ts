import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import type { GameSettings } from '../GameSettings';
import type { ServerState } from '../ServerState';

/**
 * Spawns a new game process. Its creator joins it once it is ready (see HandleGameReady) ;
 * joining leaves the creator's previous game, which closes if it becomes empty :
 * a user cannot pile up games, and the total is capped by `maxGames`.
 */
export class CreateGame {
    constructor(
        private readonly state: ServerState,
        private readonly settings: GameSettings
    ) {}

    execute(userId: string, type: string, name: string): Effect[] {
        const { state, settings } = this;
        if (!state.users.has(userId)) {
            throw DomainError.notFound('User', userId);
        }
        // starting and closing games count too : they still hold a process
        if (state.games.size >= settings.maxGames) {
            throw DomainError.invalid(
                `The server already hosts ${settings.maxGames} games. Join one with /list and /join`
            );
        }
        const game = state.openGame(type, name, userId);
        return [{ type: 'game.spawn', gameId: game.id, gameType: type, name }];
    }
}
