import { z } from 'zod';

/** -1, 0 or 1 */
const AxisSchema = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
export type Axis = z.infer<typeof AxisSchema>;

/**
 * What a player does during one tick : turn, walk, or both.
 * The client owns its angle ; the zone computes the position.
 */
export const ExplorationMoveSchema = z.object({
    /** lets the zone acknowledge the move (ackSeq) */
    seq: z.number().int().nonnegative(),
    /** where the player looks, in radians, from -PI to PI : 0 is east, PI / 2 is south */
    angle: z.number().min(-Math.PI).max(Math.PI),
    /** 1 forward, -1 backward */
    forward: AxisSchema,
    /** 1 right, -1 left */
    strafe: AxisSchema,
});
export type ExplorationMove = z.infer<typeof ExplorationMoveSchema>;
