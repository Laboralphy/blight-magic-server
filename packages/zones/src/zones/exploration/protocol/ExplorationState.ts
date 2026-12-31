import { z } from 'zod';

export const ExplorationPlayerStateSchema = z.object({
    id: z.string(),
    name: z.string(),
    color: z.string(),
    /** centre of the player, in world units */
    x: z.number(),
    y: z.number(),
    /** where the player looks, in radians, from -PI to PI : 0 is east, PI / 2 is south */
    angle: z.number(),
    /** radius of the player, in world units */
    size: z.number(),
    /** sequence number of the last move applied, for client-side prediction */
    ackSeq: z.number().int(),
});
export type ExplorationPlayerState = z.infer<typeof ExplorationPlayerStateSchema>;

export const ExplorationStateSchema = z.object({
    zoneId: z.string(),
    tick: z.number().int().nonnegative(),
    players: z.array(ExplorationPlayerStateSchema),
});
export type ExplorationState = z.infer<typeof ExplorationStateSchema>;
