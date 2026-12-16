import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChildToParent } from '@blight/protocol';
import { DotContract, type DotState } from '../src/zones/dot/protocol/protocol';
import { ZoneDefinition } from '../src/api/ZoneDefinition';
import { ZoneRuntime } from '../src/child/ZoneRuntime';
import { DotZone } from '../src/zones/dot/DotZone';
import { FakeParentChannel } from './helpers/FakeParentChannel';

/**
 * DotZone driven through its real runtime : events go through the contract validation
 */
describe('DotZone', () => {
    let channel: FakeParentChannel;
    let runtime: ZoneRuntime;

    beforeEach(() => {
        // the tick loop never fires : the tests step by hand
        vi.useFakeTimers();
        channel = new FakeParentChannel();
        // random() = 0.5 → spawn at the middle of a 10x10 arena
        const definition = new ZoneDefinition(
            DotContract,
            (api) =>
                new DotZone(api, {
                    arena: { width: 10, height: 10 },
                    inputsPerTick: 2,
                    random: () => 0.5,
                })
        );
        runtime = new ZoneRuntime('z1', definition, channel, () => {});
        runtime.run();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    function join(userId: string, name: string): void {
        channel.deliver({ type: 'player.join', userId, name });
    }

    function leave(userId: string): void {
        channel.deliver({ type: 'player.leave', userId });
    }

    function move(userId: string, seq: number, dir: string): void {
        channel.deliver({ type: 'player.event', userId, event: 'move', payload: { seq, dir } });
    }

    function states(): DotState[] {
        return channel.posted.flatMap((m: ChildToParent) =>
            m.type === 'broadcast' && m.message.type === 'zone.event' && m.message.event === 'state'
                ? [m.message.payload as DotState]
                : []
        );
    }

    function chat(): string[] {
        return channel.posted.flatMap((m) => (m.type === 'chat.post' ? [m.text] : []));
    }

    it('broadcasts the new player and announces it on chat', () => {
        join('u1', 'alice');
        runtime.step(50);
        expect(chat()).toEqual(['alice enters the arena.']);
        expect(states().at(-1)).toEqual({
            zoneId: 'z1',
            tick: 1,
            arena: { width: 10, height: 10 },
            players: [
                { id: 'u1', name: 'alice', color: 'hsl(180, 80%, 55%)', x: 5, y: 5, ackSeq: -1 },
            ],
        });
    });

    it('applies moves and acknowledges their sequence number', () => {
        join('u1', 'alice');
        move('u1', 0, 'right');
        move('u1', 1, 'up');
        runtime.step(50);
        expect(states().at(-1)!.players[0]).toMatchObject({ x: 6, y: 4, ackSeq: 1 });
    });

    it('applies at most inputsPerTick moves per tick', () => {
        join('u1', 'alice');
        for (let seq = 0; seq < 3; ++seq) {
            move('u1', seq, 'left');
        }
        runtime.step(50);
        expect(states().at(-1)!.players[0]).toMatchObject({ x: 3, ackSeq: 1 });
        runtime.step(50);
        expect(states().at(-1)!.players[0]).toMatchObject({ x: 2, ackSeq: 2 });
    });

    it('ignores replayed sequence numbers', () => {
        join('u1', 'alice');
        move('u1', 0, 'left');
        runtime.step(50);
        move('u1', 0, 'left');
        runtime.step(50);
        expect(states().at(-1)!.players[0]).toMatchObject({ x: 4 });
    });

    it('refuses invalid moves through the contract', () => {
        join('u1', 'alice');
        move('u1', 0, 'jump');
        runtime.step(50);
        expect(states().at(-1)!.players[0]).toMatchObject({ x: 5, y: 5, ackSeq: -1 });
        expect(channel.posted).toContainEqual({
            type: 'send',
            userId: 'u1',
            message: { type: 'system.error', text: expect.stringContaining('Invalid "move"') },
        });
    });

    it('clamps players to the arena', () => {
        join('u1', 'alice');
        for (let seq = 0; seq < 10; ++seq) {
            move('u1', seq, 'down');
            runtime.step(50);
        }
        expect(states().at(-1)!.players[0]).toMatchObject({ y: 9 });
    });

    it('does not broadcast when nothing changed', () => {
        join('u1', 'alice');
        runtime.step(50);
        runtime.step(50);
        runtime.step(50);
        expect(states()).toHaveLength(1);
    });

    it('removes a player', () => {
        join('u1', 'alice');
        leave('u1');
        runtime.step(50);
        expect(states().at(-1)!.players).toEqual([]);
        expect(chat().at(-1)).toBe('alice leaves the arena.');
    });
});
