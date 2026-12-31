<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { EXPLORATION_MOVES_PER_SECOND } from '@blight/zones/exploration/protocol';
import { useSessionStore } from '../../stores/sessionStore';
import { useExplorationStore } from './explorationStore';

/** key → direction on the x and y axes */
const KEYS: Record<string, readonly [number, number]> = {
    arrowup: [0, -1],
    arrowdown: [0, 1],
    arrowleft: [-1, 0],
    arrowright: [1, 0],
    z: [0, -1],
    w: [0, -1],
    s: [0, 1],
    q: [-1, 0],
    a: [-1, 0],
    d: [1, 0],
};

const exploration = useExplorationStore();
const session = useSessionStore();
const canvas = ref<HTMLCanvasElement | null>(null);
const heldKeys = new Set<string>();
let walkTimer: ReturnType<typeof setInterval> | undefined;
let resizeObserver: ResizeObserver | undefined;

function onKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (key in KEYS && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        heldKeys.add(key);
    }
}

function onKeyUp(event: KeyboardEvent): void {
    heldKeys.delete(event.key.toLowerCase());
}

/** send one step in the direction of the held keys, if any */
function walk(): void {
    let dx = 0;
    let dy = 0;
    for (const key of heldKeys) {
        const [x, y] = KEYS[key]!;
        dx += x;
        dy += y;
    }
    if (dx !== 0 || dy !== 0) {
        exploration.move(Math.atan2(dy, dx));
    }
}

/** the canvas has as many pixels as its place on the page : no fixed size */
function resize(): void {
    if (canvas.value) {
        canvas.value.width = canvas.value.clientWidth;
        canvas.value.height = canvas.value.clientHeight;
        draw();
    }
}

function draw(): void {
    const ctx = canvas.value?.getContext('2d');
    if (!ctx) {
        return;
    }
    const { width, height } = ctx.canvas;
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, width, height);
    const { level, state } = exploration;
    if (!level) {
        return;
    }
    // the whole map, centred ; `scale` converts world units to pixels
    const scale = Math.min(width, height) / (level.rows.length * level.spacing);
    const cell = level.spacing * scale;
    const left = (width - level.rows.length * cell) / 2;
    const top = (height - level.rows.length * cell) / 2;
    level.rows.forEach((row, y) => {
        [...row].forEach((symbol, x) => {
            ctx.fillStyle = symbol === '#' ? '#3d444d' : '#161b22';
            // one more pixel hides the seams between cells
            ctx.fillRect(left + x * cell, top + y * cell, cell + 1, cell + 1);
        });
    });
    for (const player of state?.players ?? []) {
        const cx = left + player.x * scale;
        const cy = top + player.y * scale;
        const radius = player.size * scale;
        ctx.fillStyle = player.color;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        if (player.id === session.userId) {
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.fillStyle = '#e6edf3';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(player.name, cx, cy - radius - 4);
    }
}

onMounted(() => {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.value!);
    walkTimer = setInterval(walk, 1000 / EXPLORATION_MOVES_PER_SECOND);
    canvas.value!.focus();
});
onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    clearInterval(walkTimer);
});
watch(() => [exploration.level, exploration.state], draw);
</script>

<template>
    <canvas
        ref="canvas"
        class="exploration-canvas"
        tabindex="0"
        title="Click here, then walk with the arrow keys (or ZQSD / WASD)"
        @keydown="onKeyDown"
        @keyup="onKeyUp"
        @blur="heldKeys.clear()"
    />
</template>

<style scoped>
.exploration-canvas {
    flex: 1;
    width: 100%;
    min-height: 240px;
    box-sizing: border-box;
    outline: none;
}
.exploration-canvas:focus {
    box-shadow: 0 0 0 2px var(--accent);
}
</style>
