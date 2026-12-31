import { defineStore } from 'pinia';
import { ref } from 'vue';
import type {
    Axis,
    ExplorationLevel,
    ExplorationMove,
    ExplorationState,
} from '@blight/zones/exploration/protocol';
import { socket } from '../../services/socket';

/**
 * Client side of the exploration zone : the level, the last state received, and the moves sent
 */
export const useExplorationStore = defineStore('exploration', () => {
    const level = ref<ExplorationLevel | null>(null);
    const state = ref<ExplorationState | null>(null);
    /** where the player looks : decided here, so that turning never waits for the server */
    const angle = ref(0);
    let nextSeq = 0;

    function eventReceived(zoneId: string, event: string, payload: unknown): void {
        if (event === 'level' && (payload as ExplorationLevel).zoneId === zoneId) {
            level.value = payload as ExplorationLevel;
        } else if (event === 'state' && (payload as ExplorationState).zoneId === zoneId) {
            state.value = payload as ExplorationState;
        }
    }

    /**
     * Turn and walk, for one tick
     * @param turn in radians, clockwise
     */
    function move(turn: number, forward: Axis, strafe: Axis): void {
        const turned = angle.value + turn;
        // back between -PI and PI
        angle.value = Math.atan2(Math.sin(turned), Math.cos(turned));
        const payload: ExplorationMove = {
            seq: nextSeq++,
            angle: angle.value,
            forward,
            strafe,
        };
        socket.send({ type: 'zone.event', event: 'move', payload });
    }

    function reset(): void {
        level.value = null;
        state.value = null;
        angle.value = 0;
        nextSeq = 0;
    }

    return { level, state, angle, eventReceived, move, reset };
});
