import { z } from 'zod';

/**
 * What does not change while the zone runs
 */
export const ExplorationLevelSchema = z.object({
    zoneId: z.string(),
    /** the map, one string per row : `#` is a wall, anything else is floor */
    rows: z.array(z.string()),
    /** width of a cell, in world units */
    spacing: z.number().positive(),
});
export type ExplorationLevel = z.infer<typeof ExplorationLevelSchema>;
