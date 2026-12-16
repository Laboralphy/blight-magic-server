import type { ChildToParent, ZoneProcessArgs } from '@blight/protocol';
import { ZoneProcess } from './ZoneProcess';
import type { IZoneProcessLauncher } from './IZoneProcessLauncher';

export type ChildMessageListener = (zoneId: string, message: ChildToParent) => void;
export type ZoneExitListener = (zoneId: string, code: number | null) => void;

export interface ZoneProcessManagerOptions {
    readyTimeoutMs?: number;
}

/**
 * Drives the zone processes : spawns them, relays traffic to them, and shuts them down.
 * It holds no game rules (who plays where, which zones are visible, when a zone closes) :
 * the caller decides, and learns about each process through its messages (`ready` first) and its exit.
 */
export class ZoneProcessManager {
    private readonly processes = new Map<string, ZoneProcess>();
    private readonly messageListeners: ChildMessageListener[] = [];
    private readonly exitListeners: ZoneExitListener[] = [];
    private readonly readyTimeoutMs: number;

    constructor(
        private readonly launcher: IZoneProcessLauncher,
        options: ZoneProcessManagerOptions = {}
    ) {
        this.readyTimeoutMs = options.readyTimeoutMs ?? 10000;
    }

    /**
     * Fork a zone process. It reports `ready` through onChildMessage, or exits (it is killed if
     * not ready in time).
     */
    spawn(args: ZoneProcessArgs): void {
        const { id } = args;
        if (this.processes.has(id)) {
            throw new Error(`zone ${id} already has a process`);
        }
        const zone = new ZoneProcess(args, this.launcher.launch(args), this.readyTimeoutMs);
        this.processes.set(id, zone);
        zone.onMessage((message) => this.messageListeners.forEach((l) => l(id, message)));
        zone.onExit((code) => {
            this.processes.delete(id);
            this.exitListeners.forEach((l) => l(id, code));
        });
    }

    pidOf(zoneId: string): number | undefined {
        return this.processes.get(zoneId)?.pid;
    }

    addPlayer(zoneId: string, userId: string, name: string): void {
        this.processes.get(zoneId)?.send({ type: 'player.join', userId, name });
    }

    removePlayer(zoneId: string, userId: string): void {
        this.processes.get(zoneId)?.send({ type: 'player.leave', userId });
    }

    /** a client event, for the zone to validate */
    sendEvent(zoneId: string, userId: string, event: string, payload: unknown): void {
        this.processes.get(zoneId)?.send({ type: 'player.event', userId, event, payload });
    }

    shutdown(zoneId: string): Promise<void> {
        return this.processes.get(zoneId)?.shutdown() ?? Promise.resolve();
    }

    async shutdownAll(): Promise<void> {
        await Promise.all([...this.processes.values()].map((zone) => zone.shutdown()));
    }

    onChildMessage(listener: ChildMessageListener): void {
        this.messageListeners.push(listener);
    }

    onZoneExit(listener: ZoneExitListener): void {
        this.exitListeners.push(listener);
    }
}
