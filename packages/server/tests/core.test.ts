import { beforeEach, describe, expect, it } from 'vitest';
import type { ServerMessage } from '@blight/protocol';
import { Core } from '../src/core/Core';
import { DomainError } from '../src/core/DomainError';
import type { Effect } from '../src/core/Effect';

/**
 * The core on plain data : no fake, no process, no socket. Effects are only checked, never run.
 */
describe('core', () => {
    let core: Core;
    /** id of the entry zone opened at boot */
    let entryId: string;

    function sentTo(effects: Effect[], userId: string): ServerMessage[] {
        return effects.flatMap((e) =>
            e.type === 'client.send' && e.userId === userId ? [e.message] : []
        );
    }

    function ofType<T extends Effect['type']>(effects: Effect[], type: T) {
        return effects.filter((e): e is Extract<Effect, { type: T }> => e.type === type);
    }

    function spawnedId(effects: Effect[]): string {
        const [spawn] = ofType(effects, 'zone.spawn');
        return spawn!.zoneId;
    }

    function ready(zoneId: string): Effect[] {
        return core.relayZoneOutput.execute(zoneId, { type: 'ready' });
    }

    /** /create, then the process says it is ready */
    function openInstance(userId: string, name: string): { zoneId: string; effects: Effect[] } {
        const zoneId = spawnedId(core.createZone.execute(userId, 'dot', name));
        return { zoneId, effects: ready(zoneId) };
    }

    function boot(): void {
        core = new Core({ types: ['dot'], entry: { type: 'dot', name: 'plaza' }, maxZones: 3 });
        entryId = spawnedId(core.openEntryZone.execute());
    }

    beforeEach(() => {
        boot();
        ready(entryId);
        core.loginUser.execute('u1', 'alice', 1000);
        core.loginUser.execute('u2', 'bob', 1000);
    });

    describe('entry zone', () => {
        it('is one persistent instance, opened once', () => {
            expect(core.state.entryZone()).toMatchObject({ id: entryId, persistent: true });
            expect(core.openEntryZone.execute()).toEqual([]);
        });

        it('lets players placed before it is ready wait, then enter', () => {
            boot();
            const login = core.loginUser.execute('u1', 'alice', 1000);
            expect(ofType(login, 'zone.addPlayer')).toEqual([]);
            expect(ofType(ready(entryId), 'zone.addPlayer')).toEqual([
                { type: 'zone.addPlayer', zoneId: entryId, userId: 'u1', name: 'alice' },
            ]);
        });

        it('is never closed when it empties', () => {
            const effects = [...core.logoutUser.execute('u1'), ...core.logoutUser.execute('u2')];
            expect(ofType(effects, 'zone.shutdown')).toEqual([]);
        });
    });

    describe('LoginUser', () => {
        it('welcomes the user and places it in the entry zone', () => {
            const effects = core.loginUser.execute('u3', 'carol', 1000);
            expect(effects).toEqual([
                {
                    type: 'client.send',
                    userId: 'u3',
                    message: { type: 'auth.welcome', userId: 'u3', name: 'carol' },
                },
                { type: 'chat.register', userId: 'u3', name: 'carol' },
                { type: 'log.info', text: 'carol logged in' },
                { type: 'zone.addPlayer', zoneId: entryId, userId: 'u3', name: 'carol' },
                {
                    type: 'client.send',
                    userId: 'u3',
                    message: {
                        type: 'zone.entered',
                        zone: { id: entryId, type: 'dot', name: 'plaza', players: 3 },
                    },
                },
                { type: 'chat.join', userId: 'u3', roomId: `zone:${entryId}` },
            ]);
        });

        it('rejects a name already in use, case-insensitively, and a second login', () => {
            expect(() => core.loginUser.execute('u3', 'ALICE', 1000)).toThrow(
                expect.objectContaining({ code: 'ALREADY_EXISTS' })
            );
            expect(() => core.loginUser.execute('u1', 'other', 1000)).toThrow('Already logged in');
        });
    });

    describe('CreateZone', () => {
        it('moves the creator out at once ; it waits, and enters once the instance is ready', () => {
            const effects = core.createZone.execute('u1', 'dot', 'arena');
            const zoneId = spawnedId(effects);
            expect(effects).toEqual([
                { type: 'zone.spawn', zoneId, zoneType: 'dot', name: 'arena' },
                { type: 'zone.removePlayer', zoneId: entryId, userId: 'u1' },
                {
                    type: 'client.send',
                    userId: 'u1',
                    message: {
                        type: 'zone.left',
                        zoneId: entryId,
                        reason: `moved to the new zone ${zoneId}`,
                    },
                },
            ]);
            expect(core.state.listZones().map((z) => z.id)).toEqual([entryId]);
            expect(() => core.joinZone.execute('u2', zoneId)).toThrow(`Zone not found: ${zoneId}`);

            const started = ready(zoneId);
            expect(sentTo(started, 'u1')).toEqual([
                {
                    type: 'zone.entered',
                    zone: { id: zoneId, type: 'dot', name: 'arena', players: 1 },
                },
            ]);
            expect(ofType(started, 'chat.join')).toEqual([
                { type: 'chat.join', userId: 'u1', roomId: `zone:${zoneId}` },
            ]);
            expect(core.state.listZones().map((z) => z.id)).toEqual([entryId, zoneId]);
        });

        it('refuses unknown zone types', () => {
            expect(() => core.createZone.execute('u1', 'chess', 'a')).toThrow(
                'Unknown zone type "chess". Zone types: dot'
            );
        });

        it('refuses to go beyond maxZones, entry, starting and closing instances included', () => {
            const { zoneId } = openInstance('u1', 'a');
            core.createZone.execute('u2', 'dot', 'b');
            expect(() => core.createZone.execute('u2', 'dot', 'c')).toThrow(
                expect.objectContaining({
                    code: 'INVALID',
                    message: expect.stringContaining('already hosts 3 zones'),
                })
            );
            core.leaveZone.execute('u1'); // a is closing, but its process still runs
            expect(() => core.createZone.execute('u1', 'dot', 'c')).toThrow(DomainError);
            core.handleZoneExit.execute(zoneId, 0);
            expect(() => core.createZone.execute('u1', 'dot', 'c')).not.toThrow();
        });

        it('lets a creator replace its own instance, which closes', () => {
            const a = openInstance('u1', 'a');
            const b = core.createZone.execute('u1', 'dot', 'b');
            expect(ofType(b, 'zone.shutdown')).toEqual([
                { type: 'zone.shutdown', zoneId: a.zoneId },
            ]);
        });

        it('closes an instance whose creator left before it was ready', () => {
            const zoneId = spawnedId(core.createZone.execute('u1', 'dot', 'a'));
            const left = core.leaveZone.execute('u1');
            expect(ofType(left, 'zone.shutdown')).toEqual([{ type: 'zone.shutdown', zoneId }]);
            expect(ready(zoneId)).toEqual([]);
            expect(core.state.listZones().map((z) => z.id)).toEqual([entryId]);
        });

        it('sends the creator back to the entry zone when the process never gets ready', () => {
            const zoneId = spawnedId(core.createZone.execute('u1', 'dot', 'a'));
            const effects = core.handleZoneExit.execute(zoneId, null);
            expect(sentTo(effects, 'u1')).toEqual([
                { type: 'system.error', text: `Zone ${zoneId}: the zone could not be started.` },
                {
                    type: 'zone.entered',
                    zone: { id: entryId, type: 'dot', name: 'plaza', players: 2 },
                },
            ]);
            expect(core.state.zones.has(zoneId)).toBe(false);
        });
    });

    describe('JoinZone / LeaveZone', () => {
        it('leaves the previous instance when joining another, which closes when empty', () => {
            const a = openInstance('u1', 'a');
            const b = openInstance('u2', 'b');
            const effects = core.joinZone.execute('u1', b.zoneId);
            expect(effects.slice(0, 3)).toEqual([
                { type: 'zone.removePlayer', zoneId: a.zoneId, userId: 'u1' },
                {
                    type: 'client.send',
                    userId: 'u1',
                    message: { type: 'zone.left', zoneId: a.zoneId, reason: 'joined another zone' },
                },
                { type: 'zone.shutdown', zoneId: a.zoneId },
            ]);
            expect(core.state.zones.get(b.zoneId)!.playerIds()).toEqual(['u2', 'u1']);
            expect(core.state.zoneOf('u1')!.id).toBe(b.zoneId);
        });

        it('refuses unknown instances, closing ones, and joining twice', () => {
            expect(() => core.joinZone.execute('u1', '42')).toThrow(
                expect.objectContaining({ code: 'NOT_FOUND' })
            );
            expect(() => core.joinZone.execute('u1', entryId)).toThrow('already in zone');
            const { zoneId } = openInstance('u1', 'a');
            core.leaveZone.execute('u1');
            expect(() => core.joinZone.execute('u2', zoneId)).toThrow('Zone not found');
        });

        it('changes nothing when it refuses', () => {
            const { zoneId } = openInstance('u1', 'a');
            expect(() => core.joinZone.execute('u1', '42')).toThrow(DomainError);
            expect(core.state.zoneOf('u1')!.id).toBe(zoneId);
            expect(core.state.zones.get(zoneId)!.status).toBe('running');
        });

        it('sends a leaving player back to the entry zone, and closes the empty instance', () => {
            const { zoneId } = openInstance('u1', 'a');
            const effects = core.leaveZone.execute('u1');
            expect(ofType(effects, 'zone.shutdown')).toEqual([{ type: 'zone.shutdown', zoneId }]);
            expect(sentTo(effects, 'u1')).toEqual([
                { type: 'zone.left', zoneId, reason: 'left' },
                {
                    type: 'zone.entered',
                    zone: { id: entryId, type: 'dot', name: 'plaza', players: 2 },
                },
            ]);
            expect(() => core.leaveZone.execute('u1')).toThrow('You are already in plaza');
        });
    });

    describe('LogoutUser', () => {
        it('removes the user from its instance and the chat, and frees its name', () => {
            const { zoneId } = openInstance('u1', 'a');
            const effects = core.logoutUser.execute('u1');
            expect(effects).toEqual([
                { type: 'zone.removePlayer', zoneId, userId: 'u1' },
                { type: 'zone.shutdown', zoneId },
                { type: 'chat.unregister', userId: 'u1' },
            ]);
            expect(core.isLoggedIn('u1')).toBe(false);
            expect(() => core.loginUser.execute('u3', 'alice', 1000)).not.toThrow();
        });

        it('ignores sessions that never logged in', () => {
            expect(core.logoutUser.execute('nobody')).toEqual([]);
        });
    });

    describe('relaying zone traffic', () => {
        it('forwards events only for players in a running instance', () => {
            expect(core.relayZoneEvent.execute('u1', 'move', { seq: 1 })).toEqual([
                {
                    type: 'zone.event',
                    zoneId: entryId,
                    userId: 'u1',
                    event: 'move',
                    payload: { seq: 1 },
                },
            ]);
            core.createZone.execute('u1', 'dot', 'a'); // u1 now waits in a starting instance
            expect(core.relayZoneEvent.execute('u1', 'move', {})).toEqual([]);
            expect(core.relayZoneEvent.execute('nobody', 'move', {})).toEqual([]);
        });

        it('broadcasts to the members of that instance only', () => {
            const { zoneId } = openInstance('u1', 'a');
            const message = { type: 'zone.event' as const, event: 'state', payload: {} };
            expect(core.relayZoneOutput.execute(zoneId, { type: 'broadcast', message })).toEqual([
                { type: 'client.sendMany', userIds: ['u1'], message },
            ]);
            expect(core.relayZoneOutput.execute(entryId, { type: 'broadcast', message })).toEqual([
                { type: 'client.sendMany', userIds: ['u2'], message },
            ]);
        });

        it('turns zone chat posts into announcements in its room, and logs errors', () => {
            const { zoneId } = openInstance('u1', 'arena');
            expect(
                core.relayZoneOutput.execute(zoneId, { type: 'chat.post', text: 'hello' })
            ).toEqual([
                { type: 'chat.announce', roomId: `zone:${zoneId}`, author: 'arena', text: 'hello' },
            ]);
            expect(core.relayZoneOutput.execute(zoneId, { type: 'error', text: 'oops' })).toEqual([
                { type: 'log.error', text: `zone ${zoneId}: oops` },
            ]);
        });
    });

    describe('HandleZoneExit', () => {
        it('sends members of a crashed instance back to the entry zone', () => {
            const { zoneId } = openInstance('u1', 'a');
            const effects = core.handleZoneExit.execute(zoneId, null);
            expect(sentTo(effects, 'u1')).toEqual([
                { type: 'zone.left', zoneId, reason: 'the zone process crashed' },
                { type: 'system.error', text: `Zone ${zoneId}: the zone process crashed.` },
                {
                    type: 'zone.entered',
                    zone: { id: entryId, type: 'dot', name: 'plaza', players: 2 },
                },
            ]);
            expect(effects.at(-1)).toEqual({ type: 'chat.closeRoom', roomId: `zone:${zoneId}` });
            expect(core.state.zones.has(zoneId)).toBe(false);
            expect(core.state.zoneOf('u1')!.id).toBe(entryId);
        });

        it('opens the entry zone again when it crashes ; its members wait for it', () => {
            const effects = core.handleZoneExit.execute(entryId, 1);
            const newEntryId = spawnedId(effects);
            expect(newEntryId).not.toBe(entryId);
            expect(core.state.entryZoneId).toBe(newEntryId);
            expect(ofType(effects, 'zone.addPlayer')).toEqual([]);
            expect(ofType(ready(newEntryId), 'zone.addPlayer').map((e) => e.userId)).toEqual([
                'u1',
                'u2',
            ]);
        });

        it('does not reopen an entry zone that never started : no restart loop', () => {
            boot();
            core.loginUser.execute('u1', 'alice', 1000);
            const effects = core.handleZoneExit.execute(entryId, 1);
            expect(ofType(effects, 'zone.spawn')).toEqual([]);
            expect(ofType(effects, 'log.error')).toHaveLength(1);
            expect(sentTo(effects, 'u1').at(-1)).toEqual({
                type: 'system.error',
                text: 'The world is not available, try again later.',
            });
        });

        it('reopens nothing, and opens nothing, once the server is stopping', () => {
            core.stopZones.execute();
            expect(ofType(core.handleZoneExit.execute(entryId, 0), 'zone.spawn')).toEqual([]);
            expect(() => core.createZone.execute('u1', 'dot', 'a')).toThrow('shutting down');
        });
    });
});
