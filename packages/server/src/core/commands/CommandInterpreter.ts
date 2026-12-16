import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ICommand } from './ICommand';

/**
 * Minimalist command line interpreter for chat lines starting with "/".
 * "/help" is built in and lists the registered commands.
 */
export class CommandInterpreter {
    private readonly commands = new Map<string, ICommand>();

    constructor(commands: ICommand[]) {
        for (const command of commands) {
            this.commands.set(command.name, command);
        }
    }

    execute(userId: string, line: string): Effect[] {
        const [name = '', ...args] = line.replace(/^\//, '').trim().split(/\s+/);
        const commandName = name.toLowerCase();
        if (commandName === 'help' || commandName === '') {
            return [this.help(userId)];
        }
        const command = this.commands.get(commandName);
        if (!command) {
            throw DomainError.invalid(`Unknown command /${commandName}. Type /help`);
        }
        return command.execute(userId, args);
    }

    private help(userId: string): Effect {
        const lines = [...this.commands.values()].map((c) => `${c.usage} — ${c.description}`);
        return Effects.info(userId, ['Commands:', ...lines, '/help — this list'].join('\n'));
    }
}
