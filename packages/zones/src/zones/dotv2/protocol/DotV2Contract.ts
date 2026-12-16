import { z } from 'zod';
import type { ZoneContract } from '@blight/protocol';
import { DirectionSchema } from './Direction';
import { DotV2StateSchema } from './DotV2State';

/**
 * The dot zone : every player is a coloured dot in a square arena
 */
export const DotV2Contract = {
    type: 'dotv2',
    clientEvents: {
        /** one step ; seq lets the zone acknowledge it (ackSeq), for client-side prediction */
        move: z.object({ seq: z.number().int().nonnegative(), dir: DirectionSchema }),
    },
    serverEvents: {
        /** snapshot, broadcast at the end of every tick in which something changed */
        state: DotV2StateSchema,
    },
} satisfies ZoneContract;
