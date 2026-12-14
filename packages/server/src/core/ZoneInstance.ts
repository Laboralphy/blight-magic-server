import type { ZoneSummary } from '@blight/protocol';

/**
 * starting : process spawned, not ready yet · running : visible and joinable ·
 * closing : asked to shut down. An instance leaves the state when its process exits.
 */
export type ZoneStatus = 'starting' | 'running' | 'closing';

/**
 * A running copy of a zone type, as the main process sees it. Its process is driven through effects.
 */
export class ZoneInstance {
    status: ZoneStatus = 'starting';
    /**
     * Members, userId → display name, in arrival order.
     * In a starting instance they wait, and enter when it is ready.
     */
    readonly players = new Map<string, string>();

    constructor(
        readonly id: string,
        readonly type: string,
        readonly name: string,
        /** never closed when empty, and opened again if its process dies */
        readonly persistent: boolean
    ) {}

    get running(): boolean {
        return this.status === 'running';
    }

    playerIds(): string[] {
        return [...this.players.keys()];
    }

    summary(): ZoneSummary {
        return { id: this.id, type: this.type, name: this.name, players: this.players.size };
    }
}
