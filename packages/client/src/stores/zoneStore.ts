import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { ZoneSummary } from '@blight/protocol';

/**
 * The zone instance the player is in ; its type tells which view to show
 */
export const useZoneStore = defineStore('zone', () => {
    const current = ref<ZoneSummary | null>(null);

    function entered(zone: ZoneSummary): void {
        current.value = zone;
    }

    function left(zoneId: string): void {
        if (current.value?.id === zoneId) {
            current.value = null;
        }
    }

    function reset(): void {
        current.value = null;
    }

    return { current, entered, left, reset };
});
