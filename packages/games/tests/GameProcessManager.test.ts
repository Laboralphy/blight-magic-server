import { afterEach, describe, expect, it } from 'vitest';
import type { ChildToParent, GameState } from '@blight/protocol';
import { GameProcessLauncher } from '../src/host/GameProcessLauncher';
import { GameProcessManager } from '../src/host/GameProcessManager';

/**
 * Feasibility proof : real child processes, real IPC
 */
describe('GameProcessManager (forks real child processes)', () => {
    let manager = new GameProcessManager(new GameProcessLauncher());

    afterEach(async () => {
        await manager.shutdownAll();
        manager = new GameProcessManager(new GameProcessLauncher());
    });

    function nextMessage(
        predicate: (gameId: string, message: ChildToParent) => boolean
    ): Promise<ChildToParent> {
        return new Promise((resolve) => {
            manager.onChildMessage((gameId, message) => {
                if (predicate(gameId, message)) {
                    resolve(message);
                }
            });
        });
    }

    function nextState(gameId: string, accept: (state: GameState) => boolean): Promise<GameState> {
        return nextMessage(
            (id, m) =>
                id === gameId &&
                m.type === 'broadcast' &&
                m.message.type === 'game.state' &&
                accept(m.message.state)
        ).then((m) => (m as { message: { state: GameState } }).message.state);
    }

    function nextExit(gameId: string): Promise<number | null> {
        return new Promise((resolve) =>
            manager.onGameExit((id, code) => id === gameId && resolve(code))
        );
    }

    async function spawnReady(id: string, name = 'arena'): Promise<void> {
        const ready = nextMessage((gameId, m) => gameId === id && m.type === 'ready');
        manager.spawn({ id, type: 'dot', name });
        await ready;
    }

    it('spawns a game, relays players and inputs, and shuts it down', async () => {
        await spawnReady('1');
        expect(manager.pidOf('1')).not.toBe(process.pid);

        const joined = nextState('1', (s) => s.players.length === 1);
        const chat = nextMessage((id, m) => id === '1' && m.type === 'chat.post');
        manager.addPlayer('1', 'u1', 'alice');
        const first = await joined;
        expect(await chat).toEqual({ type: 'chat.post', text: 'alice enters the arena.' });

        const moved = nextState('1', (s) => s.players[0]!.ackSeq === 0);
        manager.sendInput('1', 'u1', 0, first.players[0]!.x > 0 ? 'left' : 'right');
        const second = await moved;
        expect(Math.abs(second.players[0]!.x - first.players[0]!.x)).toBe(1);

        const exited = nextExit('1');
        await manager.shutdown('1');
        expect(await exited).toBe(0);
        expect(manager.pidOf('1')).toBeUndefined();
    });

    it('reports a crashed game', async () => {
        await spawnReady('1');
        const exited = nextExit('1');
        process.kill(manager.pidOf('1')!, 'SIGKILL');
        expect(await exited).toBeNull();
        expect(manager.pidOf('1')).toBeUndefined();
    });

    it('reports then kills a game that is not ready in time', async () => {
        manager = new GameProcessManager(new GameProcessLauncher(), { readyTimeoutMs: 1 });
        const error = nextMessage((id, m) => id === '1' && m.type === 'error');
        const exited = nextExit('1');
        manager.spawn({ id: '1', type: 'dot', name: 'slow' });
        expect(await error).toEqual({ type: 'error', text: 'not ready after 1 ms' });
        expect(await exited).toBeNull();
    });

    it('refuses two processes for the same game id', async () => {
        await spawnReady('1');
        expect(() => manager.spawn({ id: '1', type: 'dot', name: 'twin' })).toThrow(
            'already has a process'
        );
    });

    it('hosts several independent games in separate processes', async () => {
        await Promise.all([spawnReady('a'), spawnReady('b')]);
        expect(manager.pidOf('a')).not.toBe(manager.pidOf('b'));
    });
});
