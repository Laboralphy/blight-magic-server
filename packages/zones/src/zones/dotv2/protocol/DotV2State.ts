import { z } from 'zod';

export const DotV2PlayerStateSchema = z.object({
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
export type DotPlayerState = z.infer<typeof DotV2PlayerStateSchema>;

export const DotArenaV2Schema = z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
});
export type Arena = z.infer<typeof DotArenaV2Schema>;

export const DotV2StateSchema = z.object({
    zoneId: z.string(),
    tick: z.number().int().nonnegative(),
    arena: DotArenaV2Schema,
    players: z.array(DotV2PlayerStateSchema),
});
export type DotV2State = z.infer<typeof DotV2StateSchema>;
