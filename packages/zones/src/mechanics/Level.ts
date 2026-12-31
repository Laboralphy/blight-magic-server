import { CellMap, PHYS_NONE, PHYS_WALL, Vector, cellCenter } from '@laboralphy/raycaster386';
import { moveActor, type Actor } from '@laboralphy/raycaster386/simulation';

/** a position in world units */
export interface Position {
    x: number;
    y: number;
}

const WALL = '#';
const SPAWN = 'S';

/**
 * A square map of walls, and how actors move in it. Hides the raycaster's simulation.
 *
 * The map is drawn with one string per row : `#` is a wall, `S` a spawn point, anything else is
 * floor. Positions are in world units : a cell is `spacing` units wide.
 */
export class Level {
    readonly spawnPoints: readonly Position[];
    private readonly map = new CellMap();

    constructor(
        readonly rows: readonly string[],
        readonly spacing = 64
    ) {
        if (rows.some((row) => row.length !== rows.length)) {
            throw new Error('a level must be square');
        }
        const spawnPoints: Position[] = [];
        this.map.setSize(rows.length);
        rows.forEach((row, y) => {
            [...row].forEach((cell, x) => {
                this.map.setPhys(x, y, cell === WALL ? PHYS_WALL : PHYS_NONE);
                if (cell === SPAWN) {
                    spawnPoints.push(cellCenter(x, y, spacing));
                }
            });
        });
        if (spawnPoints.length === 0) {
            throw new Error('a level needs at least one spawn point');
        }
        this.spawnPoints = spawnPoints;
    }

    /**
     * Move an actor, sliding along the walls.
     * The raycaster only tests the arrival point of a move : a long one is cut into steps no longer
     * than the actor's radius, so that it stops right against a wall and never jumps over it.
     */
    move(actor: Actor, dx: number, dy: number): void {
        const steps = Math.ceil(Math.hypot(dx, dy) / Math.max(1, actor.size));
        const context = { map: this.map, spacing: this.spacing };
        for (let i = 0; i < steps; ++i) {
            moveActor(actor, context, new Vector(dx / steps, dy / steps));
        }
    }
}
