import type { ZonePlayer } from './ZonePlayer';

/**
 * A zone : one independent piece of game logic (a lobby, an arena, a dungeon…).
 * It acts as a controller : it listens to and emits events through its ZoneApi, and updates its own
 * game state. Each running copy (a zone instance) lives in its own child process.
 * It never persists anything.
 *
 * Template :
 *
 *     class ArenaZone implements IZone {
 *         readonly tickRate = 20;
 *         constructor(private readonly api: ZoneApi<typeof ArenaContract>) {}
 *         init() { this.api.on('move', (player, payload) => this.handleMove(player, payload)); }
 *         …
 *     }
 */
export interface IZone {
    /** update() calls per second ; 0 for a zone driven by events only */
    readonly tickRate: number;
    /** declare the event handlers here : called once, before any player joins */
    init(): void;
    onPlayerJoin(player: ZonePlayer): void;
    onPlayerLeave(player: ZonePlayer): void;
    /**
     * @param dt milliseconds elapsed since the previous update
     */
    update(dt: number): void;
}
