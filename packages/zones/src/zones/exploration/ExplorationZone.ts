import type { IZone } from '../../api/IZone';
import type { ZoneApi } from '../../api/ZoneApi';
import type { ZonePlayer } from '../../api/ZonePlayer';
import { Level } from '../../mechanics/Level';
import { explorationMap } from './explorationMap';
import { ExplorationPlayer } from './ExplorationPlayer';
import {
    EXPLORATION_MOVES_PER_SECOND,
    type ExplorationContract,
    type ExplorationState,
} from './protocol/protocol';

export interface ExplorationZoneOptions {
    level?: Level;
    random?: () => number;
}

/**
 * Proof of concept : players spawn in a map and walk around, stopped by the walls.
 * The map is sent once to each player, then a snapshot of what moves is broadcast at the end of
 * every tick in which something changed.
 */
export class ExplorationZone implements IZone {
    readonly tickRate = EXPLORATION_MOVES_PER_SECOND;
    private readonly players = new Map<string, ExplorationPlayer>();
    private readonly level: Level;
    private readonly random: () => number;
    private tick = 0;
    private dirty = false;

    constructor(
        private readonly api: ZoneApi<typeof ExplorationContract>,
        options: ExplorationZoneOptions = {}
    ) {
        this.level = options.level ?? new Level(explorationMap);
        this.random = options.random ?? Math.random;
    }

    init(): void {
        this.api.on('move', (player, { seq, angle }) =>
            this.players.get(player.id)?.queueMove(seq, angle)
        );
    }

    onPlayerJoin({ id, name }: ZonePlayer): void {
        const { spawnPoints, rows, spacing } = this.level;
        const spawn = spawnPoints[Math.floor(this.random() * spawnPoints.length)]!;
        const color = `hsl(${Math.floor(this.random() * 360)}, 80%, 55%)`;
        this.players.set(id, new ExplorationPlayer(id, name, color, spawn));
        this.dirty = true;
        this.api.emitTo(id, 'level', { zoneId: this.api.zoneId, rows: [...rows], spacing });
        this.api.postChat(`${name} arrives.`);
    }

    onPlayerLeave({ id, name }: ZonePlayer): void {
        this.players.delete(id);
        this.dirty = true;
        this.api.postChat(`${name} leaves.`);
    }

    update(): void {
        ++this.tick;
        for (const player of this.players.values()) {
            if (player.update(this.level)) {
                this.dirty = true;
            }
        }
        if (this.dirty) {
            this.dirty = false;
            this.api.broadcast('state', this.snapshot());
        }
    }

    private snapshot(): ExplorationState {
        return {
            zoneId: this.api.zoneId,
            tick: this.tick,
            players: [...this.players.values()].map((player) => player.toState()),
        };
    }
}
