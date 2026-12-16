<script setup lang="ts">
import { DotContract } from '@blight/zones/dot/protocol';
import { DotV2Contract } from '@blight/zones/dotv2/protocol';
import { useSessionStore } from '../stores/sessionStore';
import { useZoneStore } from '../stores/zoneStore';
import ChatPanel from '../components/ChatPanel.vue';
import DotCanvas from '../zones/dot/DotCanvas.vue';
import DotV2Canvas from '../zones/dotv2/DotV2Canvas.vue';

const session = useSessionStore();
const zone = useZoneStore();
</script>

<template>
    <div class="main">
        <section class="stage">
            <header>
                <strong>{{ session.name }}</strong>
                <span v-if="zone.current">
                    — zone {{ zone.current.id }} « {{ zone.current.name }} » ({{
                        zone.current.type
                    }})
                </span>
            </header>
            <!-- one view per zone type -->
            <DotCanvas v-if="zone.current?.type === DotContract.type" />
            <DotV2Canvas v-else-if="zone.current?.type === DotV2Contract.type" />
            <p v-else-if="zone.current" class="waiting">
                This client cannot show zones of type "{{ zone.current.type }}" yet.
            </p>
            <p v-else class="waiting">On the way to a zone…</p>
            <p class="help">
                Type <code>/create dot arena</code> to open a zone instance, <code>/list</code> to
                see running zones, <code>/leave</code> to go back to the entry zone,
                <code>/help</code> for all commands.
            </p>
        </section>
        <ChatPanel class="chat" />
    </div>
</template>

<style scoped>
.main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(280px, 400px);
    gap: 16px;
    height: 100vh;
    padding: 16px;
    box-sizing: border-box;
}
.stage {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
}
.waiting,
.help {
    color: var(--muted);
}
@media (max-width: 720px) {
    .main {
        grid-template-columns: 1fr;
        grid-template-rows: auto minmax(240px, 1fr);
        height: auto;
        min-height: 100vh;
    }
}
</style>
