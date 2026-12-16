import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { socket } from './services/socket';
import { ServerEventDispatcher } from './services/ServerEventDispatcher';
import { useSessionStore } from './stores/sessionStore';
import { useChatStore } from './stores/chatStore';
import { useZoneStore } from './stores/zoneStore';
import { useDotStore } from './zones/dot/dotStore';
import './style.css';
import { useDotV2Store } from './zones/dotv2/dotv2Store';

const app = createApp(App);
app.use(createPinia());
new ServerEventDispatcher({
    session: useSessionStore(),
    chat: useChatStore(),
    zone: useZoneStore(),
    dot: useDotStore(),
    dotv2: useDotV2Store(),
}).bind(socket);
app.mount('#app');
