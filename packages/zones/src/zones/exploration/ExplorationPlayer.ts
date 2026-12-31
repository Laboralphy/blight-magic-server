import { Actor } from '@laboralphy/raycaster386/simulation';
import type { Level, Position } from '../../mechanics/Level';
import type { ExplorationPlayerState } from './protocol/protocol';

interface PendingMove {
    seq: number;
    angle: number;
}

/** radius, in world units */
const SIZE = 16;
/** distance walked per move, in world units */
const STEP = 8;
/** moves a client may be late, or ahead, before some are dropped */
const MAX_PENDING_MOVES = 5;

/**
 * A player walking in a level
 */
export class ExplorationPlayer {
    private readonly actor: Actor;
    private readonly pendingMoves: PendingMove[] = [];
    /** moves it may make now : one more per tick, so that sending faster is not walking faster */
    private allowedMoves = 0;
    private ackSeq = -1;

    constructor(
        readonly id: string,
        readonly name: string,
        readonly color: string,
        { x, y }: Position
    ) {
        this.actor = new Actor(id);
        this.actor.size = SIZE;
        this.actor.position.x = x;
        this.actor.position.y = y;
    }

    /**
     * Queue a move ; it will be applied on the next ticks
     */
    queueMove(seq: number, angle: number): void {
        if (seq > this.ackSeq && this.pendingMoves.length < MAX_PENDING_MOVES) {
            this.pendingMoves.push({ seq, angle });
        }
    }

    /**
     * One tick : apply the queued moves it is allowed to make
     * @return true if any was applied
     */
    update(level: Level): boolean {
        this.allowedMoves = Math.min(this.allowedMoves + 1, MAX_PENDING_MOVES);
        const moves = this.pendingMoves.splice(0, this.allowedMoves);
        this.allowedMoves -= moves.length;
        for (const { seq, angle } of moves) {
            level.move(this.actor, Math.cos(angle) * STEP, Math.sin(angle) * STEP);
            this.ackSeq = seq;
        }
        return moves.length > 0;
    }

    toState(): ExplorationPlayerState {
        return {
            id: this.id,
            name: this.name,
            color: this.color,
            x: this.actor.position.x,
            y: this.actor.position.y,
            size: this.actor.size,
            ackSeq: this.ackSeq,
        };
    }
}
