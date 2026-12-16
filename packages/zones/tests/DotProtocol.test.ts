import { describe, expect, it } from 'vitest';
import { DotContract, DotStateSchema } from '../src/zones/dot/protocol/protocol';

describe('dot protocol', () => {
    it('validates moves and states', () => {
        const { move } = DotContract.clientEvents;
        expect(move.safeParse({ seq: 1, dir: 'up' }).success).toBe(true);
        expect(move.safeParse({ seq: 1, dir: 'jump' }).success).toBe(false);
        expect(move.safeParse({ seq: -1, dir: 'up' }).success).toBe(false);
        const state = {
            zoneId: 'z1',
            tick: 3,
            arena: { width: 64, height: 64 },
            players: [{ id: 'u1', name: 'alice', color: '#f00', x: 1, y: 2, ackSeq: 7 }],
        };
        expect(DotStateSchema.parse(state)).toEqual(state);
    });
});
