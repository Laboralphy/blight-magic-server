import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { socket } from './services/socket';
import { ServerEventDispatcher } from './services/ServerEventDispatcher';
import { useSessionStore } from './stores/sessionStore';
import { useChatStore } from './stores/chatStore';
import { useZoneStore } from './stores/zoneStore';
import './style.css';
import { clientZones } from './zones/clientZones';

const app = createApp(App);
app.use(createPinia());
new ServerEventDispatcher({
    session: useSessionStore(),
    chat: useChatStore(),
    zone: useZoneStore(),
    zoneStores: new Map(clientZones.map((z) => [z.type, z.useStore()])),
}).bind(socket);
app.mount('#app');
