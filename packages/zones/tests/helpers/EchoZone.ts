import { z } from 'zod';
import type { ZoneContract } from '@blight/protocol';
import type { IZone } from '../../src/api/IZone';
import type { ZoneApi } from '../../src/api/ZoneApi';
import type { ZonePlayer } from '../../src/api/ZonePlayer';

export const EchoContract = {
    type: 'echo',
    clientEvents: {
        say: z.object({ text: z.string().min(1).max(10) }),
        whisper: z.object({ to: z.string(), text: z.string() }),
        boom: z.object({}),
    },
    serverEvents: {
        said: z.object({ from: z.string(), text: z.string() }),
        whispered: z.object({ from: z.string(), text: z.string() }),
    },
} satisfies ZoneContract;

/**
 * A minimal zone : echoes what players say, and records what happens to it
 */
export class EchoZone implements IZone {
    readonly tickRate = 10;
    readonly log: string[] = [];
    readonly updates: number[] = [];

    constructor(private readonly api: ZoneApi<typeof EchoContract>) {}

    init(): void {
        this.log.push('init');
        this.api.on('say', (player, { text }) => this.emitSaid(player, text));
        this.api.on('whisper', (player, { to, text }) =>
            this.api.emitTo(to, 'whispered', { from: player.name, text })
        );
        this.api.on('boom', () => {
            throw new Error('kaboom');
        });
    }

    onPlayerJoin(player: ZonePlayer): void {
        this.log.push(`join ${player.name}`);
        this.api.postChat(`${player.name} is here`);
    }

    onPlayerLeave(player: ZonePlayer): void {
        this.log.push(`leave ${player.name}`);
    }

    update(dt: number): void {
        this.updates.push(dt);
    }

    emitSaid(player: ZonePlayer, text: string): void {
        this.api.broadcast('said', { from: player.name, text });
    }

    /** never called : checks the contract typing at compile time */
    typing(): void {
        // @ts-expect-error unknown server event
        this.api.broadcast('shout', { from: 'a', text: 'b' });
        // @ts-expect-error wrong payload
        this.api.broadcast('said', { from: 'a' });
        // @ts-expect-error unknown client event
        this.api.on('dance', () => {});
        // @ts-expect-error the payload type comes from the schema
        this.api.on('say', (_player, payload: { text: number }) => payload);
    }
}
