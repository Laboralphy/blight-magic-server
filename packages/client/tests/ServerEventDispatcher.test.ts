import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { ServerMessage } from '@blight/protocol';
import type { SocketStatus } from '../src/services/SocketClient';
import {
    type IServerEventSource,
    ServerEventDispatcher,
} from '../src/services/ServerEventDispatcher';
import { useSessionStore } from '../src/stores/sessionStore';
import { useChatStore } from '../src/stores/chatStore';
import { useZoneStore } from '../src/stores/zoneStore';
import { useDotStore } from '../src/zones/dot/dotStore';
import { useDotV2Store } from '../src/zones/dotv2/dotv2Store';
import type { IZoneStore } from '../src/zones/IZoneStore';

class FakeSource implements IServerEventSource {
    private readonly handlers = new Map<string, (message: ServerMessage) => void>();
    private statusListener: (status: SocketStatus) => void = () => {};

    on<T extends ServerMessage['type']>(
        type: T,
        handler: (message: Extract<ServerMessage, { type: T }>) => void
    ): void {
        this.handlers.set(type, handler as (message: ServerMessage) => void);
    }

    onStatus(listener: (status: SocketStatus) => void): void {
        this.statusListener = listener;
    }

    emit(message: ServerMessage): void {
        this.handlers.get(message.type)?.(message);
    }

    status(status: SocketStatus): void {
        this.statusListener(status);
    }
}

describe('ServerEventDispatcher', () => {
    let source: FakeSource;

    beforeEach(() => {
        setActivePinia(createPinia());
        source = new FakeSource();
        new ServerEventDispatcher({
            session: useSessionStore(),
            chat: useChatStore(),
            zone: useZoneStore(),
            zoneStores: new Map<string, IZoneStore>([
                ['dot', useDotStore()],
                ['dotv2', useDotV2Store()],
            ]),
        }).bind(source);
    });

    it('logs the user in on welcome', () => {
        source.emit({ type: 'auth.welcome', userId: 'u1', name: 'alice' });
        expect(useSessionStore().loggedIn).toBe(true);
        expect(useSessionStore().name).toBe('alice');
    });

    it('fills the chat log', () => {
        source.emit({ type: 'chat.channel', channel: 'lobby' });
        source.emit({
            type: 'chat.message',
            channel: 'lobby',
            from: { id: 'u2', name: 'bob', color: 'red' },
            text: 'hi',
            ts: 0,
        });
        const chat = useChatStore();
        expect(chat.channel).toBe('lobby');
        expect(chat.lines.at(-1)).toMatchObject({ kind: 'message', from: 'bob', text: 'hi' });
    });

    it('tracks the current zone and routes its events to the store of its type', () => {
        const zone = useZoneStore();
        const dot = useDotStore();
        source.emit({
            type: 'zone.entered',
            zone: { id: '1', name: 'a', type: 'dot', players: 1 },
        });
        const state = { zoneId: '1', tick: 1, arena: { width: 4, height: 4 }, players: [] };
        source.emit({ type: 'zone.event', event: 'state', payload: state });
        source.emit({ type: 'zone.event', event: 'state', payload: { ...state, zoneId: '2' } });
        source.emit({ type: 'zone.event', event: 'other', payload: { ...state, tick: 9 } });
        expect(dot.state).toEqual(state);
        source.emit({ type: 'zone.left', zoneId: '1', reason: 'left' });
        expect(zone.current).toBeNull();
        source.emit({
            type: 'zone.entered',
            zone: { id: '2', name: 'b', type: 'dot', players: 1 },
        });
        expect(dot.state).toBeNull();
    });

    it('ignores events of zone types it cannot show', () => {
        source.emit({
            type: 'zone.entered',
            zone: { id: '1', name: 'a', type: 'chess', players: 1 },
        });
        source.emit({
            type: 'zone.event',
            event: 'state',
            payload: { zoneId: '1', tick: 1, arena: { width: 4, height: 4 }, players: [] },
        });
        expect(useDotStore().state).toBeNull();
    });

    it('logs the user out when the socket closes', () => {
        source.emit({ type: 'auth.welcome', userId: 'u1', name: 'alice' });
        source.emit({
            type: 'zone.entered',
            zone: { id: '1', name: 'a', type: 'dot', players: 1 },
        });
        source.status('closed');
        expect(useSessionStore().loggedIn).toBe(false);
        expect(useSessionStore().error).toBe('Disconnected from the server');
        expect(useZoneStore().current).toBeNull();
    });
});
