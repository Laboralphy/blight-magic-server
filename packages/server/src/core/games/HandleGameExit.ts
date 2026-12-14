import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { gameRoom, LOBBY_ROOM } from '../Rooms';
import type { ServerState } from '../ServerState';

/**
 * A game process is gone (shut down, crashed, or never ready) :
 * its players are sent back to the lobby, and the game is forgotten
 */
export class HandleGameExit {
    constructor(private readonly state: ServerState) {}

    execute(gameId: string, code: number | null): Effect[] {
        const { state } = this;
        const game = state.removeGame(gameId);
        const effects: Effect[] = [Effects.log(`game ${gameId} exited (code ${code})`)];
        if (!game) {
            return effects;
        }
        if (game.status === 'starting') {
            if (state.users.has(game.creatorId)) {
                effects.push(
                    Effects.error(game.creatorId, `Game "${game.name}" could not be started.`)
                );
            }
            return effects;
        }
        const crashed = code !== 0;
        const reason = crashed ? 'the game process crashed' : 'the game was closed';
        for (const userId of game.players.keys()) {
            effects.push(Effects.send(userId, { type: 'game.left', gameId, reason }));
            if (crashed) {
                effects.push(
                    Effects.error(userId, `Game ${gameId}: ${reason}. Back to the lobby.`)
                );
            }
            effects.push({ type: 'chat.join', userId, roomId: LOBBY_ROOM });
        }
        effects.push({ type: 'chat.closeRoom', roomId: gameRoom(gameId) });
        return effects;
    }
}
