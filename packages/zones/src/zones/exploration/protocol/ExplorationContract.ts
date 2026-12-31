import { z } from 'zod';
import type { ZoneContract } from '@blight/protocol';
import { ExplorationLevelSchema } from './ExplorationLevel';
import { ExplorationStateSchema } from './ExplorationState';

/**
 * How many moves a walking client sends per second. The zone ticks at the same rate, and applies
 * one move per tick on average.
 */
export const EXPLORATION_MOVES_PER_SECOND = 20;

/**
 * The exploration zone : players walk around a map with walls
 */
export const ExplorationContract = {
    type: 'exploration',
    clientEvents: {
        /** walk one step ; angle in radians, 0 is east and PI / 2 is south */
        move: z.object({ seq: z.number().int().nonnegative(), angle: z.number() }),
    },
    serverEvents: {
        /** sent once to each player, when it joins */
        level: ExplorationLevelSchema,
        /** snapshot, broadcast at the end of every tick in which something changed */
        state: ExplorationStateSchema,
    },
} satisfies ZoneContract;
