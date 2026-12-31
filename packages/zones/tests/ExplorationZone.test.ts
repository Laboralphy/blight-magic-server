import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZoneDefinition } from '../src/api/ZoneDefinition';
import { ZoneRuntime } from '../src/child/ZoneRuntime';
import { Level } from '../src/mechanics/Level';
import { ExplorationZone } from '../src/zones/exploration/ExplorationZone';
import {
    ExplorationContract,
    type ExplorationMove,
    type ExplorationPlayerState,
    type ExplorationState,
} from '../src/zones/exploration/protocol/protocol';
import { FakeParentChannel } from './helpers/FakeParentChannel';

const ROWS = ['#####', '#...#', '#.S.#', '#...#', '#####'];
const EAST = 0;
const SOUTH = Math.PI / 2;

/**
 * ExplorationZone driven through its real runtime : events go through the contract validation
 */
describe('ExplorationZone', () => {
    let channel: FakeParentChannel;
    let runtime: ZoneRuntime;

    beforeEach(() => {
        // the tick loop never fires : the tests step by hand
        vi.useFakeTimers();
        channel = new FakeParentChannel();
        const definition = new ZoneDefinition(
            ExplorationContract,
            (api) => new ExplorationZone(api, { level: new Level(ROWS), random: () => 0.5 })
        );
        runtime = new ZoneRuntime('z1', definition, channel, () => {});
        runtime.run();
        channel.deliver({ type: 'player.join', userId: 'u1', name: 'alice' });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    /** walks forward, to the east, unless told otherwise */
    function move(seq: number, changes: Partial<ExplorationMove> = {}): void {
        channel.deliver({
            type: 'player.event',
            userId: 'u1',
            event: 'move',
            payload: { seq, angle: EAST, forward: 1, strafe: 0, ...changes },
        });
    }

    function states(): ExplorationState[] {
        return channel.posted.flatMap((m) =>
            m.type === 'broadcast' && m.message.type === 'zone.event' && m.message.event === 'state'
                ? [m.message.payload as ExplorationState]
                : []
        );
    }

    function alice(): ExplorationPlayerState {
        return states().at(-1)!.players[0]!;
    }

    it('sends the level to the player who joins, and only once', () => {
        runtime.step(50);
        const levels = channel.posted.filter(
            (m) =>
                m.type !== 'ready' &&
                'message' in m &&
                m.message.type === 'zone.event' &&
                m.message.event === 'level'
        );
        expect(levels).toEqual([
            {
                type: 'send',
                userId: 'u1',
                message: {
                    type: 'zone.event',
                    event: 'level',
                    payload: { zoneId: 'z1', rows: ROWS, spacing: 64 },
                },
            },
        ]);
    });

    it('spawns the player on a spawn point', () => {
        runtime.step(50);
        expect(alice()).toMatchObject({ name: 'alice', x: 160, y: 160, angle: 0, ackSeq: -1 });
    });

    it('applies a move and acknowledges it', () => {
        move(0);
        runtime.step(50);
        expect(alice()).toMatchObject({ x: 168, y: 160, ackSeq: 0 });
    });

    it('stops at the walls', () => {
        for (let seq = 0; seq < 20; ++seq) {
            move(seq);
            runtime.step(50);
        }
        expect(alice()).toMatchObject({ x: 239, y: 160, ackSeq: 19 });
    });

    it('does not walk faster when moves are sent faster', () => {
        for (let tick = 0; tick < 5; ++tick) {
            for (let i = 0; i < 4; ++i) {
                move(tick * 4 + i);
            }
            runtime.step(50);
        }
        expect(alice().x).toBe(160 + 5 * 8);
    });

    it.each([
        ['forward', EAST, 1, 0, 168, 160],
        ['backward', EAST, -1, 0, 152, 160],
        ['to its right', EAST, 0, 1, 160, 168],
        ['to its left', EAST, 0, -1, 160, 152],
        ['forward, looking south', SOUTH, 1, 0, 160, 168],
        ['to its right, looking south', SOUTH, 0, 1, 152, 160],
    ] as const)('walks %s', (_, angle, forward, strafe, x, y) => {
        move(0, { angle, forward, strafe });
        runtime.step(50);
        expect(alice().x).toBeCloseTo(x);
        expect(alice().y).toBeCloseTo(y);
        expect(alice().angle).toBe(angle);
    });

    it('does not walk faster on both axes', () => {
        move(0, { forward: 1, strafe: 1 });
        runtime.step(50);
        expect(Math.hypot(alice().x - 160, alice().y - 160)).toBeCloseTo(8);
    });

    it('turns on the spot', () => {
        move(0, { angle: -Math.PI, forward: 0 });
        runtime.step(50);
        expect(alice()).toMatchObject({ x: 160, y: 160, angle: -Math.PI, ackSeq: 0 });
    });

    it.each([{ angle: 4 }, { forward: 2 as 1 }])('refuses %o through the contract', (changes) => {
        move(0, changes);
        runtime.step(50);
        expect(alice()).toMatchObject({ x: 160, angle: 0, ackSeq: -1 });
        expect(channel.posted).toContainEqual({
            type: 'send',
            userId: 'u1',
            message: { type: 'system.error', text: expect.stringContaining('Invalid "move"') },
        });
    });

    it('does not broadcast when nothing changed', () => {
        runtime.step(50);
        runtime.step(50);
        expect(states()).toHaveLength(1);
    });

    it('removes a player who leaves', () => {
        channel.deliver({ type: 'player.leave', userId: 'u1' });
        runtime.step(50);
        expect(states().at(-1)!.players).toEqual([]);
    });
});
