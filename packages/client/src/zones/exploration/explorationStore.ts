import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { ClientEventPayload } from '@blight/protocol';
import type {
    ExplorationContract,
    ExplorationLevel,
    ExplorationState,
} from '@blight/zones/exploration/protocol';
import { socket } from '../../services/socket';

/**
 * Client side of the exploration zone : the level, the last state received, and the moves sent
 */
export const useExplorationStore = defineStore('exploration', () => {
    const level = ref<ExplorationLevel | null>(null);
    const state = ref<ExplorationState | null>(null);
    let nextSeq = 0;

    function eventReceived(zoneId: string, event: string, payload: unknown): void {
        if (event === 'level' && (payload as ExplorationLevel).zoneId === zoneId) {
            level.value = payload as ExplorationLevel;
        } else if (event === 'state' && (payload as ExplorationState).zoneId === zoneId) {
            state.value = payload as ExplorationState;
        }
    }

    /**
     * Walk one step
     * @param angle in radians, 0 is east and PI / 2 is south
     */
    function move(angle: number): void {
        const payload: ClientEventPayload<typeof ExplorationContract, 'move'> = {
            seq: nextSeq++,
            angle,
        };
        socket.send({ type: 'zone.event', event: 'move', payload });
    }

    function reset(): void {
        level.value = null;
        state.value = null;
        nextSeq = 0;
    }

    return { level, state, eventReceived, move, reset };
});
