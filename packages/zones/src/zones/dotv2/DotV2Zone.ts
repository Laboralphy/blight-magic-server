import type { Arena, Direction, DotV2Contract, DotV2State } from './protocol/protocol';
import type { IZone } from '../../api/IZone';
import type { ZoneApi } from '../../api/ZoneApi';
import type { ZonePlayer } from '../../api/ZonePlayer';
import { DotV2Player } from './DotV2Player';

export interface DotZoneOptions {
    arena?: Arena;
    tickRate?: number;
    /** inputs applied per player and per tick */
    inputsPerTick?: number;
    random?: () => number;
}

/**
 * The simplest possible zone : every player is a coloured dot in a square arena.
 * Server-authoritative : moves are queued, applied on the next ticks, and a snapshot is broadcast
 * at the end of every tick in which something changed.
 */
export class DotV2Zone implements IZone {
    readonly tickRate: number;
    private readonly players = new Map<string, DotV2Player>();
    private readonly arena: Arena;
    private readonly inputsPerTick: number;
    private readonly random: () => number;
    private tick = 0;
    private dirty = true;

    constructor(
        private readonly api: ZoneApi<typeof DotV2Contract>,
        options: DotZoneOptions = {}
    ) {
        this.tickRate = options.tickRate ?? 20;
        this.arena = options.arena ?? { width: 64, height: 64 };
        this.inputsPerTick = options.inputsPerTick ?? 2;
        this.random = options.random ?? Math.random;
    }

    init(): void {
        this.api.on('move', (player, { seq, dir }) => this.handleMove(player, seq, dir));
    }

    onPlayerJoin(player: ZonePlayer): void {
        const color = `hsl(${Math.floor(this.random() * 360)}, 80%, 55%)`;
        const x = Math.floor(this.random() * this.arena.width);
        const y = Math.floor(this.random() * this.arena.height);
        this.players.set(player.id, new DotV2Player(player.id, player.name, color, x, y));
        this.dirty = true;
        this.api.postChat(`${player.name} enters the arena.`);
    }

    onPlayerLeave(player: ZonePlayer): void {
        if (this.players.delete(player.id)) {
            this.dirty = true;
            this.api.postChat(`${player.name} leaves the arena.`);
        }
    }

    handleMove(player: ZonePlayer, seq: number, dir: Direction): void {
        this.players.get(player.id)?.queueInput(seq, dir);
    }

    update(): void {
        ++this.tick;
        for (const player of this.players.values()) {
            if (player.applyInputs(this.arena, this.inputsPerTick)) {
                this.dirty = true;
            }
        }
        if (this.dirty) {
            this.dirty = false;
            this.emitState();
        }
    }

    emitState(): void {
        this.api.broadcast('state', this.snapshot());
    }

    private snapshot(): DotV2State {
        return {
            zoneId: this.api.zoneId,
            tick: this.tick,
            arena: this.arena,
            players: [...this.players.values()].map((player) => player.toState()),
        };
    }
}
