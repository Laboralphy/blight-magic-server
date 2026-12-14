import { describe, expect, it } from 'vitest';
import { CommandInterpreter } from '../src/core/commands/CommandInterpreter';
import type { ICommand } from '../src/core/commands/ICommand';
import type { Effect } from '../src/core/Effect';

class RecordingCommand implements ICommand {
    readonly name = 'echo';
    readonly usage = '/echo {text}';
    readonly description = 'records its arguments';
    readonly calls: { userId: string; args: string[] }[] = [];

    execute(userId: string, args: string[]): Effect[] {
        this.calls.push({ userId, args });
        return [];
    }
}

describe('CommandInterpreter', () => {
    const echo = new RecordingCommand();
    const interpreter = new CommandInterpreter([echo]);

    it('parses the command name case-insensitively and splits arguments', () => {
        interpreter.execute('u1', '/ECHO  a   b c');
        expect(echo.calls).toEqual([{ userId: 'u1', args: ['a', 'b', 'c'] }]);
    });

    it('rejects unknown commands', () => {
        expect(() => interpreter.execute('u1', '/nope')).toThrow(
            expect.objectContaining({
                code: 'INVALID',
                message: 'Unknown command /nope. Type /help',
            })
        );
    });

    it('lists commands on /help', () => {
        const [help] = interpreter.execute('u1', '/help');
        expect(help).toMatchObject({
            type: 'client.send',
            userId: 'u1',
            message: {
                type: 'system.info',
                text: expect.stringContaining('/echo {text} — records its arguments'),
            },
        });
    });
});
