import type { Direction } from '@blight/protocol';
import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';

const NOTHING: Effect[] = [];

/**
 * Forwards a player input to the process of its game. Hot path : one map lookup.
 */
export class RelayGameInput {
    constructor(private readonly state: ServerState) {}

    execute(userId: string, seq: number, dir: Direction): Effect[] {
        const game = this.state.gameOf(userId);
        if (!game?.running) {
            return NOTHING;
        }
        return [{ type: 'game.input', gameId: game.id, userId, seq, dir }];
    }
}
