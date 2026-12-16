import { z } from 'zod';
import type { ZoneContract } from '@blight/protocol';
import { DirectionSchema } from './Direction';
import { DotStateSchema } from './DotState';

/**
 * The dot zone : every player is a coloured dot in a square arena
 */
export const DotContract = {
    type: 'dot',
    clientEvents: {
        /** one step ; seq lets the zone acknowledge it (ackSeq), for client-side prediction */
        move: z.object({ seq: z.number().int().nonnegative(), dir: DirectionSchema }),
    },
    serverEvents: {
        /** snapshot, broadcast at the end of every tick in which something changed */
        state: DotStateSchema,
    },
} satisfies ZoneContract;
