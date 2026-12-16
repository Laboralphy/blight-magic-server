import { z } from 'zod';

/**
 * Public description of a running zone instance, as listed by /list
 */
export const ZoneSummarySchema = z.object({
    id: z.string(),
    /** zone type, which tells the client which view to show */
    type: z.string(),
    name: z.string(),
    players: z.number().int().nonnegative(),
});
export type ZoneSummary = z.infer<typeof ZoneSummarySchema>;
