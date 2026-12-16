import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ServerMessage, ZoneSummary } from '@blight/protocol';
import type { DotState } from '@blight/zones/dot/protocol';
import { Application } from '../src/shell/Application';
import { readSettings } from '../src/shell/settings';
import { TestClient } from './helpers/TestClient';

type ZoneEvent = Extract<ServerMessage, { type: 'zone.event' }>;

/**
 * Whole system : HTTP + WebSocket main process, real zone processes
 */
describe('end to end', () => {
    const app = new Application({ ...readSettings({}), port: 0, host: '127.0.0.1' });
    let base = '';
    let url = '';
    let entry: ZoneSummary;
    const clients: TestClient[] = [];

    async function login(name: string): Promise<TestClient> {
        const client = await TestClient.connect(url);
        clients.push(client);
        client.send({ type: 'auth.login', name });
        await client.expect('auth.welcome');
        entry = (await client.expect('zone.entered')).zone;
        await client.expect('chat.channel', (m) => m.channel === `zone:${entry.id}`);
        return client;
    }

    /** next dot state of a zone matching `accept` */
    async function dotState(
        client: TestClient,
        zoneId: string,
        accept: (state: DotState) => boolean
    ): Promise<DotState> {
        const isState = (m: ZoneEvent) =>
            m.event === 'state' && (m.payload as DotState).zoneId === zoneId;
        const m = await client.expect(
            'zone.event',
            (e) => isState(e) && accept(e.payload as DotState)
        );
        return m.payload as DotState;
    }

    async function zones(): Promise<ZoneSummary[]> {
        return (await (await fetch(`${base}/api/zones`)).json()) as ZoneSummary[];
    }

    beforeAll(async () => {
        const address = await app.start();
        base = `http://127.0.0.1:${address.port}`;
        url = `ws://127.0.0.1:${address.port}/ws`;
    });

    afterAll(async () => {
        clients.forEach((c) => c.close());
        await app.stop();
    });

    it('serves the health endpoint', async () => {
        const response = await fetch(`${base}/api/health`);
        expect(await response.json()).toEqual({ status: 'ok' });
    });

    it('refuses chat before login and duplicate names', async () => {
        const anonymous = await TestClient.connect(url);
        clients.push(anonymous);
        anonymous.say('hello');
        expect((await anonymous.expect('system.error')).text).toBe('Please log in first');

        await login('carol');
        anonymous.send({ type: 'auth.login', name: 'Carol' });
        expect((await anonymous.expect('auth.error')).reason).toContain('already exists');
    });

    it('places players in the entry zone, where they chat and move', async () => {
        const alice = await login('alice');
        expect(entry).toMatchObject({ type: 'dot', name: 'plaza' });
        const bob = await login('bob');

        alice.say('hi bob');
        const chat = await bob.expect('chat.message', (m) => m.text === 'hi bob');
        expect(chat.from.name).toBe('alice');

        const before = await dotState(alice, entry.id, (s) =>
            s.players.some((p) => p.name === 'bob')
        );
        const bobBefore = before.players.find((p) => p.name === 'bob')!;
        bob.send({
            type: 'zone.event',
            event: 'move',
            payload: { seq: 0, dir: bobBefore.x > 0 ? 'left' : 'right' },
        });
        // alice sees bob move : event went bob → main → zone → main → alice
        const after = await dotState(alice, entry.id, (s) =>
            s.players.some((p) => p.name === 'bob' && p.ackSeq === 0)
        );
        expect(Math.abs(after.players.find((p) => p.name === 'bob')!.x - bobBefore.x)).toBe(1);

        bob.send({ type: 'zone.event', event: 'move', payload: { seq: 1, dir: 'jump' } });
        expect((await bob.expect('system.error')).text).toContain('Invalid "move"');
    });

    it('creates, joins and leaves a zone instance', async () => {
        const dave = await login('dave');
        const erin = await login('erin');

        dave.say('/create dot arena');
        await dave.expect('zone.left', (m) => m.zoneId === entry.id);
        const { zone } = await dave.expect('zone.entered');
        expect(zone).toMatchObject({ name: 'arena', type: 'dot', players: 1 });
        await dave.expect('chat.channel', (m) => m.channel === `zone:${zone.id}`);
        await dotState(dave, zone.id, (s) => s.players.length === 1);
        expect(await zones()).toContainEqual({
            id: zone.id,
            name: 'arena',
            type: 'dot',
            players: 1,
        });

        erin.say(`/join ${zone.id}`);
        await erin.expect('zone.entered', (m) => m.zone.id === zone.id);
        // the zone announces arrivals on its own chat room, through the main process
        await dave.expect('chat.message', (m) => m.text === 'erin enters the arena.');
        await dotState(dave, zone.id, (s) => s.players.length === 2);

        erin.say('/leave');
        await erin.expect('zone.left', (m) => m.zoneId === zone.id);
        await erin.expect('zone.entered', (m) => m.zone.id === entry.id);
        await dotState(dave, zone.id, (s) => s.players.length === 1);

        erin.say('/list');
        const list = await erin.expect('system.info', (m) => m.text.startsWith('Zones:'));
        expect(list.text).toContain(`[${zone.id}] arena (dot) — 1 player(s)`);
        expect(list.text).toContain(`[${entry.id}] plaza (dot)`);
    });

    it('closes an instance when its last player leaves', async () => {
        const frank = await login('frank');
        frank.say('/create dot lonely');
        const { zone } = await frank.expect('zone.entered');
        frank.say('/leave');
        await frank.expect('zone.entered', (m) => m.zone.id === entry.id);
        await expect.poll(zones).not.toContainEqual(expect.objectContaining({ id: zone.id }));
        frank.say(`/join ${zone.id}`);
        expect((await frank.expect('system.error')).text).toBe(`Zone not found: ${zone.id}`);
    });

    it('drops a connection that sends an oversized message', async () => {
        const gina = await login('gina');
        const closed = gina.closed();
        gina.sendRaw('x'.repeat(65 * 1024));
        expect(await closed).toBe(1009);
    });
});
