import type { ZoneProcessManager } from '@blight/zones';
import type { Core } from '../core/Core';
import type { EffectRunner } from './EffectRunner';
import type { Logger } from './Logger';

/**
 * Turns events coming from zone processes into core calls
 */
export class ZoneEventBridge {
    constructor(
        private readonly zones: ZoneProcessManager,
        private readonly core: Core,
        private readonly runner: EffectRunner,
        private readonly logger: Logger
    ) {}

    start(): void {
        const { zones, core, runner, logger } = this;
        zones.onChildMessage((zoneId, message) => {
            try {
                runner.run(core.relayZoneOutput.execute(zoneId, message));
            } catch (e) {
                logger.error(`relaying a message of zone ${zoneId}`, e);
            }
        });
        zones.onZoneExit((zoneId, code) => {
            try {
                runner.run(core.handleZoneExit.execute(zoneId, code));
            } catch (e) {
                logger.error(`handling the exit of zone ${zoneId}`, e);
            }
        });
    }
}
