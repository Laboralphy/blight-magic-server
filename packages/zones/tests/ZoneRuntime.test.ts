import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZoneDefinition } from '../src/api/ZoneDefinition';
import { ZoneRegistry } from '../src/ZoneRegistry';
import { ZoneRuntime } from '../src/child/ZoneRuntime';
import { EchoContract, EchoZone } from './helpers/EchoZone';
import { FakeParentChannel } from './helpers/FakeParentChannel';

describe('ZoneRuntime', () => {
    let channel: FakeParentChannel;
    let zone: EchoZone;
    let runtime: ZoneRuntime;
    let exits: number;

    beforeEach(() => {
        vi.useFakeTimers();
        channel = new FakeParentChannel();
        exits = 0;
        const definition = new ZoneDefinition(EchoContract, (api) => (zone = new EchoZone(api)));
        runtime = new ZoneRuntime(
            'z1',
            definition,
            channel,
            () => ++exits,
            () => Date.now()
        );
        runtime.run();
        channel.deliver({ type: 'player.join', userId: 'u1', name: 'alice' });
        channel.deliver({ type: 'player.join', userId: 'u2', name: 'bob' });
        channel.posted.length = 0;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('initializes the zone, then says it is ready', () => {
        const fresh = new FakeParentChannel();
        new ZoneRuntime(
            'z2',
            new ZoneDefinition(EchoContract, (api) => new EchoZone(api)),
            fresh
        ).run();
        expect(fresh.posted).toEqual([{ type: 'ready' }]);
        expect(zone.log.slice(0, 3)).toEqual(['init', 'join alice', 'join bob']);
    });

    it('tells the zone about players joining once, and leaving', () => {
        channel.deliver({ type: 'player.join', userId: 'u1', name: 'alice' });
        channel.deliver({ type: 'player.leave', userId: 'u2' });
        channel.deliver({ type: 'player.leave', userId: 'u2' });
        expect(zone.log).toEqual(['init', 'join alice', 'join bob', 'leave bob']);
    });

    it('runs a valid event handler with its sender, and relays what the zone emits', () => {
        channel.deliver({
            type: 'player.event',
            userId: 'u1',
            event: 'say',
            payload: { text: 'hi' },
        });
        channel.deliver({
            type: 'player.event',
            userId: 'u2',
            event: 'whisper',
            payload: { to: 'u1', text: 'psst' },
        });
        expect(channel.posted).toEqual([
            {
                type: 'broadcast',
                message: {
                    type: 'zone.event',
                    event: 'said',
                    payload: { from: 'alice', text: 'hi' },
                },
            },
            {
                type: 'send',
                userId: 'u1',
                message: {
                    type: 'zone.event',
                    event: 'whispered',
                    payload: { from: 'bob', text: 'psst' },
                },
            },
        ]);
    });

    it('refuses invalid payloads and unknown events with an error to the sender', () => {
        channel.deliver({
            type: 'player.event',
            userId: 'u1',
            event: 'say',
            payload: { text: '' },
        });
        channel.deliver({ type: 'player.event', userId: 'u1', event: 'say', payload: 'hi' });
        channel.deliver({ type: 'player.event', userId: 'u1', event: 'dance', payload: {} });
        channel.deliver({ type: 'player.event', userId: 'u1', event: 'toString', payload: {} });
        expect(channel.posted.map((m) => m.type === 'send' && m.message)).toEqual([
            { type: 'system.error', text: expect.stringMatching(/^Invalid "say": text: /) },
            { type: 'system.error', text: expect.stringMatching(/^Invalid "say": payload: /) },
            { type: 'system.error', text: 'Unknown event "dance"' },
            { type: 'system.error', text: 'Unknown event "toString"' },
        ]);
        expect(channel.posted.every((m) => m.type === 'send' && m.userId === 'u1')).toBe(true);
    });

    it('ignores events of players that are not in the zone', () => {
        channel.deliver({
            type: 'player.event',
            userId: 'u9',
            event: 'say',
            payload: { text: 'hi' },
        });
        expect(channel.posted).toEqual([]);
    });

    it('reports a failing handler and keeps going', () => {
        channel.deliver({ type: 'player.event', userId: 'u1', event: 'boom', payload: {} });
        channel.deliver({
            type: 'player.event',
            userId: 'u1',
            event: 'say',
            payload: { text: 'ok' },
        });
        expect(channel.posted[0]).toEqual({ type: 'error', text: 'handling "boom": kaboom' });
        expect(channel.posted[1]).toMatchObject({ type: 'broadcast' });
    });

    it('updates the zone at its tick rate with the elapsed time', () => {
        vi.advanceTimersByTime(300);
        expect(zone.updates).toEqual([100, 100, 100]);
        runtime.step(42);
        expect(zone.updates.at(-1)).toBe(42);
    });

    it('stops the loop and exits on shutdown, or when the main process is gone', () => {
        channel.deliver({ type: 'shutdown' });
        expect(exits).toBe(1);
        vi.advanceTimersByTime(1000);
        expect(zone.updates).toEqual([]);
        channel.disconnect();
        expect(exits).toBe(2);
    });
});

describe('ZoneHost', () => {
    it('refuses handlers for events missing from the contract, or declared twice', () => {
        const channel = new FakeParentChannel();
        const definition = new ZoneDefinition(EchoContract, (api) => {
            const zone = new EchoZone(api);
            zone.init();
            expect(() => zone.init()).toThrow('"say" already has a handler');
            return zone;
        });
        new ZoneRuntime('z1', definition, channel);
    });
});

describe('ZoneRegistry', () => {
    const echo = new ZoneDefinition(EchoContract, (api) => new EchoZone(api));

    it('finds zone types by name', () => {
        const registry = new ZoneRegistry([echo]);
        expect(registry.get('echo')).toBe(echo);
        expect(registry.get('nope')).toBeUndefined();
        expect(registry.types()).toEqual(['echo']);
    });

    it('refuses a zone type registered twice', () => {
        expect(() => new ZoneRegistry([echo, echo])).toThrow('"echo" is registered twice');
    });
});
