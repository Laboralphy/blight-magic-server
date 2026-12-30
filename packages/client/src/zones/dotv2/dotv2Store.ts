import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { ClientEventPayload } from '@blight/protocol';
import type { Direction, DotV2Contract, DotV2State } from '@blight/zones/dotv2/protocol';
import { socket } from '../../services/socket';

/**
 * Client side of the dot zone : the last state received, and the moves sent
 */
export const useDotV2Store = defineStore('dotv2', () => {
    const state = ref<DotV2State | null>(null);
    let nextSeq = 0;

    /**
     * An event of the dot zone instance the player is in (zone → client events are typed by the
     * contract, not validated)
     */
    function eventReceived(zoneId: string, event: string, payload: unknown): void {
        if (event === 'state' && (payload as DotV2State).zoneId === zoneId) {
            state.value = payload as DotV2State;
        }
    }

    /**
     * Send a move ; the sequence number lets the zone acknowledge it (ackSeq),
     * which client-side prediction will rely on.
     */
    function move(dir: Direction): void {
        const payload: ClientEventPayload<typeof DotV2Contract, 'move'> = { seq: nextSeq++, dir };
        socket.send({ type: 'zone.event', event: 'move', payload });
    }

    function reset(): void {
        state.value = null;
        nextSeq = 0;
    }

    return { state, eventReceived, move, reset };
});
