import type { GameSummary } from '@blight/protocol';

/**
 * starting : process spawned, not ready yet · running : visible and joinable ·
 * closing : asked to shut down. A game leaves the state when its process exits.
 */
export type GameStatus = 'starting' | 'running' | 'closing';

/**
 * A game as the main process sees it. Its child process is driven through effects.
 */
export class Game {
    status: GameStatus = 'starting';
    /** userId → display name, in joining order */
    readonly players = new Map<string, string>();

    constructor(
        readonly id: string,
        readonly type: string,
        readonly name: string,
        /** joins the game as soon as it is running */
        readonly creatorId: string
    ) {}

    get running(): boolean {
        return this.status === 'running';
    }

    playerIds(): string[] {
        return [...this.players.keys()];
    }

    summary(): GameSummary {
        return { id: this.id, name: this.name, type: this.type, players: this.players.size };
    }
}
