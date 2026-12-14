import type { ChildProcess } from 'node:child_process';
import type { ZoneProcessArgs } from '@blight/protocol';

/**
 * Starts the OS process hosting a zone instance
 */
export interface IZoneProcessLauncher {
    launch(args: ZoneProcessArgs): ChildProcess;
}
