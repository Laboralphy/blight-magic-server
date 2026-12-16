import { z } from 'zod';

/**
 * IPC messages sent by the main process to a zone process
 */
export const ParentToChildSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('player.join'),
        userId: z.string(),
        name: z.string(),
    }),
    z.object({
        type: z.literal('player.leave'),
        userId: z.string(),
    }),
    /** a zone event sent by a player ; its payload is validated by the zone's contract */
    z.object({
        type: z.literal('player.event'),
        userId: z.string(),
        event: z.string().min(1),
        payload: z.unknown(),
    }),
    z.object({
        type: z.literal('shutdown'),
    }),
]);
export type ParentToChild = z.infer<typeof ParentToChildSchema>;
