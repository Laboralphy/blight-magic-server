/**
 * Entry point of a zone process, forked by ZoneProcessLauncher
 */
import { parseArgs } from 'node:util';
import { zoneRegistry } from '../zones';
import { ParentChannel } from './ParentChannel';
import { ZoneRuntime } from './ZoneRuntime';

const { values } = parseArgs({
    options: {
        id: { type: 'string' },
        type: { type: 'string' },
        name: { type: 'string', default: '' },
    },
});

const definition = values.type === undefined ? undefined : zoneRegistry.get(values.type);
if (!values.id || !definition) {
    console.error(`zone process: missing --id, or unknown --type "${values.type}"`);
    process.exit(1);
}

new ZoneRuntime(values.id, definition, new ParentChannel(process)).run();
