import { afterEach, describe, expect, it } from 'vitest';
import type { ChildToParent } from '@blight/protocol';
import type { DotState } from '../src/zones/dot/protocol/protocol';
import { ZoneProcessLauncher } from '../src/host/ZoneProcessLauncher';
import { ZoneProcessManager } from '../src/host/ZoneProcessManager';

/**
 * Feasibility proof : real child processes, real IPC
 */
describe('ZoneProcessManager (forks real child processes)', () => {
    let manager = new ZoneProcessManager(new ZoneProcessLauncher());

    afterEach(async () => {
        await manager.shutdownAll();
        manager = new ZoneProcessManager(new ZoneProcessLauncher());
    });

    function nextMessage(
        predicate: (zoneId: string, message: ChildToParent) => boolean
    ): Promise<ChildToParent> {
        return new Promise((resolve) => {
            manager.onChildMessage((zoneId, message) => {
                if (predicate(zoneId, message)) {
                    resolve(message);
                }
            });
        });
    }

    function nextState(zoneId: string, accept: (state: DotState) => boolean): Promise<DotState> {
        return nextMessage(
            (id, m) =>
                id === zoneId &&
                m.type === 'broadcast' &&
                m.message.type === 'zone.event' &&
                m.message.event === 'state' &&
                accept(m.message.payload as DotState)
        ).then((m) => (m as { message: { payload: DotState } }).message.payload);
    }

    function nextExit(zoneId: string): Promise<number | null> {
        return new Promise((resolve) =>
            manager.onZoneExit((id, code) => id === zoneId && resolve(code))
        );
    }

    async function spawnReady(id: string, name = 'arena'): Promise<void> {
        const ready = nextMessage((zoneId, m) => zoneId === id && m.type === 'ready');
        manager.spawn({ id, type: 'dot', name });
        await ready;
    }

    it('spawns a zone, relays players and events, and shuts it down', async () => {
        await spawnReady('1');
        expect(manager.pidOf('1')).not.toBe(process.pid);

        const joined = nextState('1', (s) => s.players.length === 1);
        const chat = nextMessage((id, m) => id === '1' && m.type === 'chat.post');
        manager.addPlayer('1', 'u1', 'alice');
        const first = await joined;
        expect(await chat).toEqual({ type: 'chat.post', text: 'alice enters the arena.' });

        const moved = nextState('1', (s) => s.players[0]!.ackSeq === 0);
        manager.sendEvent('1', 'u1', 'move', {
            seq: 0,
            dir: first.players[0]!.x > 0 ? 'left' : 'right',
        });
        const second = await moved;
        expect(Math.abs(second.players[0]!.x - first.players[0]!.x)).toBe(1);

        const exited = nextExit('1');
        await manager.shutdown('1');
        expect(await exited).toBe(0);
        expect(manager.pidOf('1')).toBeUndefined();
    });

    it('reports a crashed zone', async () => {
        await spawnReady('1');
        const exited = nextExit('1');
        process.kill(manager.pidOf('1')!, 'SIGKILL');
        expect(await exited).toBeNull();
        expect(manager.pidOf('1')).toBeUndefined();
    });

    it('reports then kills a zone that is not ready in time', async () => {
        manager = new ZoneProcessManager(new ZoneProcessLauncher(), { readyTimeoutMs: 1 });
        const error = nextMessage((id, m) => id === '1' && m.type === 'error');
        const exited = nextExit('1');
        manager.spawn({ id: '1', type: 'dot', name: 'slow' });
        expect(await error).toEqual({ type: 'error', text: 'not ready after 1 ms' });
        expect(await exited).toBeNull();
    });

    it('refuses two processes for the same zone id', async () => {
        await spawnReady('1');
        expect(() => manager.spawn({ id: '1', type: 'dot', name: 'twin' })).toThrow(
            'already has a process'
        );
    });

    it('hosts several independent zones in separate processes', async () => {
        await Promise.all([spawnReady('a'), spawnReady('b')]);
        expect(manager.pidOf('a')).not.toBe(manager.pidOf('b'));
    });
});
