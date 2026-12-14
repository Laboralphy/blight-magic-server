import { describe, expect, it } from 'vitest';
import {
    ClientMessageSchema,
    DotContract,
    DotStateSchema,
    ParentToChildSchema,
    ServerMessageSchema,
    ZONE_CONTRACTS,
} from '../src';

describe('ClientMessageSchema', () => {
    it('accepts a valid login and trims the name', () => {
        const msg = ClientMessageSchema.parse({ type: 'auth.login', name: '  alice ' });
        expect(msg).toEqual({ type: 'auth.login', name: 'alice' });
    });

    it('rejects names with forbidden characters', () => {
        expect(ClientMessageSchema.safeParse({ type: 'auth.login', name: 'a b' }).success).toBe(
            false
        );
    });

    it('accepts any zone event envelope, and leaves its payload to the zone', () => {
        const msg = { type: 'zone.event', event: 'move', payload: { anything: true } };
        expect(ClientMessageSchema.parse(msg)).toEqual(msg);
        expect(ClientMessageSchema.safeParse({ type: 'zone.event', event: '' }).success).toBe(
            false
        );
        expect(ClientMessageSchema.safeParse({ type: 'nope' }).success).toBe(false);
    });
});

describe('ServerMessageSchema', () => {
    it('round-trips a zone event through JSON', () => {
        const msg = {
            type: 'zone.event' as const,
            event: 'state',
            payload: { zoneId: 'z1', tick: 3, arena: { width: 64, height: 64 }, players: [] },
        };
        expect(ServerMessageSchema.parse(JSON.parse(JSON.stringify(msg)))).toEqual(msg);
    });
});

describe('ParentToChildSchema', () => {
    it('accepts a player event', () => {
        const msg = { type: 'player.event', userId: 'u1', event: 'move', payload: {} };
        expect(ParentToChildSchema.parse(msg)).toEqual(msg);
    });
});

describe('DotContract', () => {
    it('is bundled by zone type', () => {
        expect(ZONE_CONTRACTS.dot).toBe(DotContract);
    });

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
