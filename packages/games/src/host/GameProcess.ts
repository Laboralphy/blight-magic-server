import type { ChildProcess } from 'node:child_process';
import type { ChildToParent, GameProcessArgs, ParentToChild } from '@blight/protocol';

/**
 * Main-process handle on one game child process : typed IPC and process lifecycle.
 * Holds no game rules : who plays, and when to close, is decided by the main process core.
 * A child that does not say `ready` in time is reported with an `error` message, then killed.
 */
export class GameProcess {
    private readonly messageListeners: ((message: ChildToParent) => void)[] = [];
    private exited = false;

    constructor(
        private readonly args: GameProcessArgs,
        private readonly child: ChildProcess,
        readyTimeoutMs: number
    ) {
        const readyTimer = setTimeout(() => {
            this.emit({ type: 'error', text: `not ready after ${readyTimeoutMs} ms` });
            this.kill();
        }, readyTimeoutMs);
        this.child.on('message', (message: ChildToParent) => {
            if (message.type === 'ready') {
                clearTimeout(readyTimer);
            }
            this.emit(message);
        });
        this.child.once('exit', () => {
            clearTimeout(readyTimer);
            this.exited = true;
        });
    }

    get id(): string {
        return this.args.id;
    }

    get pid(): number | undefined {
        return this.child.pid;
    }

    onMessage(listener: (message: ChildToParent) => void): void {
        this.messageListeners.push(listener);
    }

    onExit(listener: (code: number | null) => void): void {
        this.child.once('exit', (code) => listener(code));
    }

    send(message: ParentToChild): void {
        if (!this.exited && this.child.connected) {
            this.child.send(message);
        }
    }

    /**
     * Ask the child to stop, and kill it if it does not comply in time
     */
    async shutdown(timeoutMs = 2000): Promise<void> {
        if (this.exited) {
            return;
        }
        const exited = new Promise<void>((resolve) => this.child.once('exit', () => resolve()));
        this.send({ type: 'shutdown' });
        const timer = setTimeout(() => this.kill(), timeoutMs);
        await exited;
        clearTimeout(timer);
    }

    kill(): void {
        this.child.kill('SIGKILL');
    }

    private emit(message: ChildToParent): void {
        for (const listener of this.messageListeners) {
            listener(message);
        }
    }
}
