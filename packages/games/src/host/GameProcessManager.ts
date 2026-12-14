import type { ChildToParent, Direction, GameProcessArgs } from '@blight/protocol';
import { GameProcess } from './GameProcess';
import type { IGameProcessLauncher } from './IGameProcessLauncher';

export type ChildMessageListener = (gameId: string, message: ChildToParent) => void;
export type GameExitListener = (gameId: string, code: number | null) => void;

export interface GameProcessManagerOptions {
    readyTimeoutMs?: number;
}

/**
 * Drives the game child processes : spawns them, relays traffic to them, and shuts them down.
 * It holds no game rules (who plays where, which games are visible, when a game closes) :
 * the caller decides, and learns about each process through its messages (`ready` first) and its exit.
 */
export class GameProcessManager {
    private readonly processes = new Map<string, GameProcess>();
    private readonly messageListeners: ChildMessageListener[] = [];
    private readonly exitListeners: GameExitListener[] = [];
    private readonly readyTimeoutMs: number;

    constructor(
        private readonly launcher: IGameProcessLauncher,
        options: GameProcessManagerOptions = {}
    ) {
        this.readyTimeoutMs = options.readyTimeoutMs ?? 10000;
    }

    /**
     * Fork a game process. It reports `ready` through onChildMessage, or exits (it is killed if
     * not ready in time).
     */
    spawn(args: GameProcessArgs): void {
        const { id } = args;
        if (this.processes.has(id)) {
            throw new Error(`game ${id} already has a process`);
        }
        const game = new GameProcess(args, this.launcher.launch(args), this.readyTimeoutMs);
        this.processes.set(id, game);
        game.onMessage((message) => this.messageListeners.forEach((l) => l(id, message)));
        game.onExit((code) => {
            this.processes.delete(id);
            this.exitListeners.forEach((l) => l(id, code));
        });
    }

    pidOf(gameId: string): number | undefined {
        return this.processes.get(gameId)?.pid;
    }

    addPlayer(gameId: string, userId: string, name: string): void {
        this.processes.get(gameId)?.send({ type: 'player.join', userId, name });
    }

    removePlayer(gameId: string, userId: string): void {
        this.processes.get(gameId)?.send({ type: 'player.leave', userId });
    }

    sendInput(gameId: string, userId: string, seq: number, dir: Direction): void {
        this.processes.get(gameId)?.send({ type: 'player.input', userId, seq, dir });
    }

    shutdown(gameId: string): Promise<void> {
        return this.processes.get(gameId)?.shutdown() ?? Promise.resolve();
    }

    async shutdownAll(): Promise<void> {
        await Promise.all([...this.processes.values()].map((game) => game.shutdown()));
    }

    onChildMessage(listener: ChildMessageListener): void {
        this.messageListeners.push(listener);
    }

    onGameExit(listener: GameExitListener): void {
        this.exitListeners.push(listener);
    }
}
