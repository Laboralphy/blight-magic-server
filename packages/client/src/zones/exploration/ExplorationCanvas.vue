<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { EXPLORATION_MOVES_PER_SECOND, type Axis } from '@blight/zones/exploration/protocol';
import { useSessionStore } from '../../stores/sessionStore';
import { useExplorationStore } from './explorationStore';

type Action = 'turnLeft' | 'turnRight' | 'forward' | 'backward' | 'strafeLeft' | 'strafeRight';

const KEYS: Record<string, Action> = {
    arrowleft: 'turnLeft',
    arrowright: 'turnRight',
    arrowup: 'forward',
    z: 'forward',
    w: 'forward',
    arrowdown: 'backward',
    s: 'backward',
    q: 'strafeLeft',
    a: 'strafeLeft',
    d: 'strafeRight',
};
/** radians per second */
const TURN_SPEED = Math.PI;

const exploration = useExplorationStore();
const session = useSessionStore();
const canvas = ref<HTMLCanvasElement | null>(null);
const heldKeys = new Set<string>();
let actTimer: ReturnType<typeof setInterval> | undefined;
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

/** 1, -1, or 0 when none or both of two opposite actions are held */
function axis(positive: Action, negative: Action): Axis {
    const actions = new Set([...heldKeys].map((key) => KEYS[key]));
    return (Number(actions.has(positive)) - Number(actions.has(negative))) as Axis;
}

/** send what the held keys do during one tick, if anything */
function act(): void {
    const turn = axis('turnRight', 'turnLeft');
    const forward = axis('forward', 'backward');
    const strafe = axis('strafeRight', 'strafeLeft');
    if (turn !== 0 || forward !== 0 || strafe !== 0) {
        exploration.move((turn * TURN_SPEED) / EXPLORATION_MOVES_PER_SECOND, forward, strafe);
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
        const isMe = player.id === session.userId;
        const angle = isMe ? exploration.angle : player.angle;
        // a line from the centre, where the player looks
        ctx.strokeStyle = player.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * radius * 2, cy + Math.sin(angle) * radius * 2);
        ctx.stroke();
        if (isMe) {
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.fillStyle = '#e6edf3';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(player.name, cx, cy - radius * 2 - 4);
    }
}

onMounted(() => {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.value!);
    actTimer = setInterval(act, 1000 / EXPLORATION_MOVES_PER_SECOND);
    canvas.value!.focus();
});
onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    clearInterval(actTimer);
});
watch(() => [exploration.level, exploration.state, exploration.angle], draw);
</script>

<template>
    <canvas
        ref="canvas"
        class="exploration-canvas"
        tabindex="0"
        title="Click here, then : left / right arrows to turn, up / down to walk, Q D (or A D) to strafe"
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
