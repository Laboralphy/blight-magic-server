import { z } from 'zod';

export const DotPlayerStateSchema = z.object({
    id: z.string(),
    name: z.string(),
    color: z.string(),
    x: z.number(),
    y: z.number(),
    /**
     * Sequence number of the last input of this player processed by the server.
     * The owning client uses it to reconcile its predicted position.
     */
    ackSeq: z.number().int(),
});
export type DotPlayerState = z.infer<typeof DotPlayerStateSchema>;

export const ArenaSchema = z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
});
export type Arena = z.infer<typeof ArenaSchema>;

export const DotStateSchema = z.object({
    zoneId: z.string(),
    tick: z.number().int().nonnegative(),
    arena: ArenaSchema,
    players: z.array(DotPlayerStateSchema),
});
export type DotState = z.infer<typeof DotStateSchema>;
