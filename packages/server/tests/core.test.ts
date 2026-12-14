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

    function sentTo(effects: Effect[], userId: string): ServerMessage[] {
        return effects.flatMap((e) =>
            e.type === 'client.send' && e.userId === userId ? [e.message] : []
        );
    }

    function ofType<T extends Effect['type']>(effects: Effect[], type: T) {
        return effects.filter((e): e is Extract<Effect, { type: T }> => e.type === type);
    }

    /** /create then the process says it is ready */
    function startGame(userId: string, name: string): { gameId: string; effects: Effect[] } {
        const [spawn] = ofType(core.createGame.execute(userId, 'dot', name), 'game.spawn');
        const gameId = spawn!.gameId;
        return { gameId, effects: core.relayGameOutput.execute(gameId, { type: 'ready' }) };
    }

    beforeEach(() => {
        core = new Core({ maxGames: 2 });
        core.loginUser.execute('u1', 'alice', 1000);
        core.loginUser.execute('u2', 'bob', 1000);
    });

    describe('LoginUser', () => {
        it('welcomes the user and puts it in the lobby', () => {
            const effects = core.loginUser.execute('u3', 'carol', 1000);
            expect(effects.slice(0, 3)).toEqual([
                {
                    type: 'client.send',
                    userId: 'u3',
                    message: { type: 'auth.welcome', userId: 'u3', name: 'carol' },
                },
                { type: 'chat.register', userId: 'u3', name: 'carol' },
                { type: 'chat.join', userId: 'u3', roomId: 'lobby' },
            ]);
            expect(core.state.users.get('u3')).toEqual({
                id: 'u3',
                name: 'carol',
                tsConnected: 1000,
            });
        });

        it('rejects a name already in use, case-insensitively, and a second login', () => {
            expect(() => core.loginUser.execute('u3', 'ALICE', 1000)).toThrow(
                expect.objectContaining({ code: 'ALREADY_EXISTS' })
            );
            expect(() => core.loginUser.execute('u1', 'other', 1000)).toThrow('Already logged in');
        });
    });

    describe('CreateGame', () => {
        it('spawns a game that stays invisible until its process is ready', () => {
            const effects = core.createGame.execute('u1', 'dot', 'arena');
            expect(effects).toEqual([
                { type: 'game.spawn', gameId: '1', gameType: 'dot', name: 'arena' },
            ]);
            expect(core.state.listGames()).toEqual([]);
            expect(() => core.joinGame.execute('u2', '1')).toThrow('Game not found: 1');
        });

        it('puts the creator in its game once ready', () => {
            const { gameId, effects } = startGame('u1', 'arena');
            expect(ofType(effects, 'game.addPlayer')).toEqual([
                { type: 'game.addPlayer', gameId, userId: 'u1', name: 'alice' },
            ]);
            expect(sentTo(effects, 'u1')).toEqual([
                {
                    type: 'game.joined',
                    game: { id: gameId, name: 'arena', type: 'dot', players: 1 },
                },
                { type: 'system.info', text: `Game ${gameId} "arena" created.` },
            ]);
            expect(ofType(effects, 'chat.join')).toEqual([
                { type: 'chat.join', userId: 'u1', roomId: `game:${gameId}` },
            ]);
            expect(core.state.listGames()).toEqual([
                { id: gameId, name: 'arena', type: 'dot', players: 1 },
            ]);
        });

        it('refuses to create a game beyond maxGames, starting and closing games included', () => {
            const { gameId } = startGame('u1', 'a');
            core.createGame.execute('u2', 'dot', 'b');
            expect(() => core.createGame.execute('u2', 'dot', 'c')).toThrow(
                expect.objectContaining({
                    code: 'INVALID',
                    message: expect.stringContaining('already hosts 2 games'),
                })
            );
            core.leaveGame.execute('u1'); // a is closing, but its process still runs
            expect(() => core.createGame.execute('u1', 'dot', 'c')).toThrow(DomainError);
            core.handleGameExit.execute(gameId, 0);
            expect(() => core.createGame.execute('u1', 'dot', 'c')).not.toThrow();
        });

        it('lets a creator replace its own game, which closes', () => {
            const a = startGame('u1', 'a');
            const b = startGame('u1', 'b');
            expect(ofType(b.effects, 'game.shutdown')).toEqual([
                { type: 'game.shutdown', gameId: a.gameId },
            ]);
            expect(core.state.listGames().map((g) => g.name)).toEqual(['b']);
        });

        it('closes a game whose creator left before it was ready', () => {
            const [spawn] = ofType(core.createGame.execute('u1', 'dot', 'a'), 'game.spawn');
            core.logoutUser.execute('u1');
            const effects = core.relayGameOutput.execute(spawn!.gameId, { type: 'ready' });
            expect(ofType(effects, 'game.shutdown')).toHaveLength(1);
            expect(core.state.listGames()).toEqual([]);
        });

        it('tells the creator when the process dies before being ready', () => {
            const [spawn] = ofType(core.createGame.execute('u1', 'dot', 'a'), 'game.spawn');
            const effects = core.handleGameExit.execute(spawn!.gameId, null);
            expect(sentTo(effects, 'u1')).toEqual([
                { type: 'system.error', text: 'Game "a" could not be started.' },
            ]);
            expect(core.state.games.size).toBe(0);
        });
    });

    describe('JoinGame / LeaveGame', () => {
        it('leaves the previous game when joining another one, which closes when empty', () => {
            const a = startGame('u1', 'a');
            const b = startGame('u2', 'b');
            const effects = core.joinGame.execute('u1', b.gameId);
            expect(effects.slice(0, 2)).toEqual([
                { type: 'game.removePlayer', gameId: a.gameId, userId: 'u1' },
                { type: 'game.shutdown', gameId: a.gameId },
            ]);
            expect(sentTo(effects, 'u1')[0]).toEqual({
                type: 'game.left',
                gameId: a.gameId,
                reason: 'joined another game',
            });
            expect(core.state.games.get(b.gameId)!.playerIds()).toEqual(['u2', 'u1']);
            expect(core.state.gameOf('u1')!.id).toBe(b.gameId);
        });

        it('refuses unknown games, closing games and joining twice', () => {
            expect(() => core.joinGame.execute('u1', '42')).toThrow(
                expect.objectContaining({ code: 'NOT_FOUND' })
            );
            const { gameId } = startGame('u1', 'a');
            expect(() => core.joinGame.execute('u1', gameId)).toThrow('already in game');
            core.leaveGame.execute('u1');
            expect(() => core.joinGame.execute('u2', gameId)).toThrow('Game not found');
        });

        it('changes nothing when it refuses', () => {
            const { gameId } = startGame('u1', 'a');
            expect(() => core.joinGame.execute('u1', '42')).toThrow(DomainError);
            expect(core.state.gameOf('u1')!.id).toBe(gameId);
            expect(core.state.games.get(gameId)!.status).toBe('running');
        });

        it('sends a leaving player back to the lobby, and closes the empty game', () => {
            const { gameId } = startGame('u1', 'a');
            const effects = core.leaveGame.execute('u1');
            expect(effects).toEqual([
                { type: 'game.removePlayer', gameId, userId: 'u1' },
                { type: 'game.shutdown', gameId },
                {
                    type: 'client.send',
                    userId: 'u1',
                    message: { type: 'game.left', gameId, reason: 'left' },
                },
                { type: 'chat.join', userId: 'u1', roomId: 'lobby' },
            ]);
            expect(core.state.listGames()).toEqual([]);
            expect(() => core.leaveGame.execute('u1')).toThrow('You are not in a game');
        });
    });

    describe('LogoutUser', () => {
        it('removes the user from its game and the chat, and frees its name', () => {
            const { gameId } = startGame('u1', 'a');
            const effects = core.logoutUser.execute('u1');
            expect(effects).toEqual([
                { type: 'game.removePlayer', gameId, userId: 'u1' },
                { type: 'game.shutdown', gameId },
                { type: 'chat.unregister', userId: 'u1' },
            ]);
            expect(core.isLoggedIn('u1')).toBe(false);
            expect(() => core.loginUser.execute('u3', 'alice', 1000)).not.toThrow();
        });

        it('ignores sessions that never logged in', () => {
            expect(core.logoutUser.execute('nobody')).toEqual([]);
        });
    });

    describe('relaying game traffic', () => {
        it('forwards inputs only for players in a game', () => {
            expect(core.relayGameInput.execute('u1', 0, 'up')).toEqual([]);
            const { gameId } = startGame('u1', 'a');
            expect(core.relayGameInput.execute('u1', 1, 'up')).toEqual([
                { type: 'game.input', gameId, userId: 'u1', seq: 1, dir: 'up' },
            ]);
        });

        it('broadcasts game output to the players of that game only', () => {
            const { gameId } = startGame('u1', 'a');
            startGame('u2', 'b');
            const state = {
                type: 'game.state' as const,
                state: { gameId, tick: 1, arena: { width: 4, height: 4 }, players: [] },
            };
            expect(
                core.relayGameOutput.execute(gameId, { type: 'broadcast', message: state })
            ).toEqual([{ type: 'client.sendMany', userIds: ['u1'], message: state }]);
        });

        it('turns game chat posts into announcements in the game room, and logs errors', () => {
            const { gameId } = startGame('u1', 'arena');
            expect(
                core.relayGameOutput.execute(gameId, { type: 'chat.post', text: 'hello' })
            ).toEqual([
                { type: 'chat.announce', roomId: `game:${gameId}`, author: 'arena', text: 'hello' },
            ]);
            expect(core.relayGameOutput.execute(gameId, { type: 'error', text: 'oops' })).toEqual([
                { type: 'log.error', text: `game ${gameId}: oops` },
            ]);
        });
    });

    describe('HandleGameExit', () => {
        it('sends players of a crashed game back to the lobby and forgets the game', () => {
            const { gameId } = startGame('u1', 'a');
            const effects = core.handleGameExit.execute(gameId, null);
            expect(sentTo(effects, 'u1')).toEqual([
                { type: 'game.left', gameId, reason: 'the game process crashed' },
                {
                    type: 'system.error',
                    text: `Game ${gameId}: the game process crashed. Back to the lobby.`,
                },
            ]);
            expect(ofType(effects, 'chat.join')).toEqual([
                { type: 'chat.join', userId: 'u1', roomId: 'lobby' },
            ]);
            expect(ofType(effects, 'chat.closeRoom')).toEqual([
                { type: 'chat.closeRoom', roomId: `game:${gameId}` },
            ]);
            expect(core.state.gameOf('u1')).toBeUndefined();
            expect(core.state.games.has(gameId)).toBe(false);
        });
    });
});
