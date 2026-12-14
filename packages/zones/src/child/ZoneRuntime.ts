import type { ParentToChild, ZoneContract } from '@blight/protocol';
import type { IZone } from '../api/IZone';
import type { ZoneDefinition } from '../api/ZoneDefinition';
import type { ZonePlayer } from '../api/ZonePlayer';
import type { IParentChannel } from './IParentChannel';
import { ZoneHost } from './ZoneHost';

/**
 * Glue between the IPC channel and a zone, inside a zone process : players, events and update loop.
 *
 * Errors : an exception in an event handler is reported to the main process and the zone goes on
 * (a client must not be able to kill an instance). One in update() is a zone bug : the process
 * crashes, and the main process sends its players back.
 */
export class ZoneRuntime {
    private readonly players = new Map<string, ZonePlayer>();
    private readonly host: ZoneHost<ZoneContract>;
    private readonly zone: IZone;
    private timer: NodeJS.Timeout | undefined;

    constructor(
        zoneId: string,
        definition: ZoneDefinition,
        private readonly channel: IParentChannel,
        private readonly exit: () => void = () => process.exit(0),
        private readonly now: () => number = () => performance.now()
    ) {
        this.host = new ZoneHost(zoneId, definition.contract, channel);
        this.zone = definition.create(this.host);
    }

    run(): void {
        this.channel.onMessage((message) => this.dispatch(message));
        this.channel.onParentGone(() => this.terminate());
        this.zone.init();
        this.startLoop();
        this.channel.post({ type: 'ready' });
    }

    /**
     * One update. Public so tests can drive the zone by hand.
     */
    step(dt: number): void {
        this.zone.update(dt);
    }

    private startLoop(): void {
        const { tickRate } = this.zone;
        if (tickRate <= 0) {
            return;
        }
        let last = this.now();
        this.timer = setInterval(() => {
            const now = this.now();
            this.step(now - last);
            last = now;
        }, 1000 / tickRate);
    }

    private dispatch(message: ParentToChild): void {
        switch (message.type) {
            case 'player.join': {
                if (this.players.has(message.userId)) {
                    return;
                }
                const player: ZonePlayer = { id: message.userId, name: message.name };
                this.players.set(player.id, player);
                this.zone.onPlayerJoin(player);
                return;
            }
            case 'player.leave': {
                const player = this.players.get(message.userId);
                if (player) {
                    this.players.delete(player.id);
                    this.zone.onPlayerLeave(player);
                }
                return;
            }
            case 'player.event': {
                const player = this.players.get(message.userId);
                if (player) {
                    this.handleEvent(player, message.event, message.payload);
                }
                return;
            }
            case 'shutdown':
                this.terminate();
                return;
        }
    }

    private handleEvent(player: ZonePlayer, event: string, payload: unknown): void {
        try {
            const refused = this.host.dispatch(player, event, payload);
            if (refused !== undefined) {
                this.channel.post({
                    type: 'send',
                    userId: player.id,
                    message: { type: 'system.error', text: refused },
                });
            }
        } catch (e) {
            const reason = e instanceof Error ? e.message : String(e);
            this.channel.post({ type: 'error', text: `handling "${event}": ${reason}` });
        }
    }

    private terminate(): void {
        clearInterval(this.timer);
        this.timer = undefined;
        this.exit();
    }
}
