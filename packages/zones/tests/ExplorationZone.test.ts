import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZoneDefinition } from '../src/api/ZoneDefinition';
import { ZoneRuntime } from '../src/child/ZoneRuntime';
import { Level } from '../src/mechanics/Level';
import { ExplorationZone } from '../src/zones/exploration/ExplorationZone';
import {
    ExplorationContract,
    type ExplorationPlayerState,
    type ExplorationState,
} from '../src/zones/exploration/protocol/protocol';
import { FakeParentChannel } from './helpers/FakeParentChannel';

const ROWS = ['#####', '#...#', '#.S.#', '#...#', '#####'];
const EAST = 0;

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

    function move(seq: number, angle: unknown): void {
        channel.deliver({
            type: 'player.event',
            userId: 'u1',
            event: 'move',
            payload: { seq, angle },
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
        expect(alice()).toMatchObject({ name: 'alice', x: 160, y: 160, ackSeq: -1 });
    });

    it('applies a move and acknowledges it', () => {
        move(0, EAST);
        runtime.step(50);
        expect(alice()).toMatchObject({ x: 168, y: 160, ackSeq: 0 });
    });

    it('stops at the walls', () => {
        for (let seq = 0; seq < 20; ++seq) {
            move(seq, EAST);
            runtime.step(50);
        }
        expect(alice()).toMatchObject({ x: 239, y: 160, ackSeq: 19 });
    });

    it('does not walk faster when moves are sent faster', () => {
        for (let tick = 0; tick < 5; ++tick) {
            for (let i = 0; i < 4; ++i) {
                move(tick * 4 + i, EAST);
            }
            runtime.step(50);
        }
        expect(alice().x).toBe(160 + 5 * 8);
    });

    it('refuses an invalid angle through the contract', () => {
        move(0, 'east');
        runtime.step(50);
        expect(alice()).toMatchObject({ x: 160, ackSeq: -1 });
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
