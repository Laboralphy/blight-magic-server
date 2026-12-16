import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { ClientEventPayload } from '@blight/protocol';
import type { Direction, DotContract, DotState } from '@blight/zones/dot/protocol';
import { socket } from '../../services/socket';

/**
 * Client side of the dot zone : the last state received, and the moves sent
 */
export const useDotStore = defineStore('dot', () => {
    const state = ref<DotState | null>(null);
    let nextSeq = 0;

    /**
     * An event of the dot zone instance the player is in (zone → client events are typed by the
     * contract, not validated)
     */
    function eventReceived(zoneId: string, event: string, payload: unknown): void {
        if (event === 'state' && (payload as DotState).zoneId === zoneId) {
            state.value = payload as DotState;
        }
    }

    /**
     * Send a move ; the sequence number lets the zone acknowledge it (ackSeq),
     * which client-side prediction will rely on.
     */
    function move(dir: Direction): void {
        const payload: ClientEventPayload<typeof DotContract, 'move'> = { seq: nextSeq++, dir };
        socket.send({ type: 'zone.event', event: 'move', payload });
    }

    function reset(): void {
        state.value = null;
        nextSeq = 0;
    }

    return { state, eventReceived, move, reset };
});
