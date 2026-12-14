import type { GameProcessManager } from '@blight/games';
import type { Core } from '../core/Core';
import type { EffectRunner } from './EffectRunner';
import type { Logger } from './Logger';

/**
 * Turns events coming from game child processes into core calls
 */
export class GameEventBridge {
    constructor(
        private readonly games: GameProcessManager,
        private readonly core: Core,
        private readonly runner: EffectRunner,
        private readonly logger: Logger
    ) {}

    start(): void {
        const { games, core, runner, logger } = this;
        games.onChildMessage((gameId, message) => {
            try {
                runner.run(core.relayGameOutput.execute(gameId, message));
            } catch (e) {
                logger.error(`relaying a message of game ${gameId}`, e);
            }
        });
        games.onGameExit((gameId, code) => {
            try {
                runner.run(core.handleGameExit.execute(gameId, code));
            } catch (e) {
                logger.error(`handling the exit of game ${gameId}`, e);
            }
        });
    }
}
