import { CommandInterpreter } from './commands/CommandInterpreter';
import { CreateCommand } from './commands/CreateCommand';
import { JoinCommand } from './commands/JoinCommand';
import { LeaveCommand } from './commands/LeaveCommand';
import { ListCommand } from './commands/ListCommand';
import { CreateGame } from './games/CreateGame';
import { HandleGameExit } from './games/HandleGameExit';
import { HandleGameReady } from './games/HandleGameReady';
import { JoinGame } from './games/JoinGame';
import { LeaveGame } from './games/LeaveGame';
import { RelayGameInput } from './games/RelayGameInput';
import { RelayGameOutput } from './games/RelayGameOutput';
import type { GameSettings } from './GameSettings';
import { LoginUser } from './session/LoginUser';
import { LogoutUser } from './session/LogoutUser';
import { ServerState } from './ServerState';

/**
 * The functional core, wired : every use case, over one shared state.
 * Use cases change the state and return the effects to perform ; they never do I/O.
 * They throw a DomainError before changing anything when a request is refused.
 */
export class Core {
    readonly loginUser: LoginUser;
    readonly logoutUser: LogoutUser;
    readonly createGame: CreateGame;
    readonly joinGame: JoinGame;
    readonly leaveGame: LeaveGame;
    readonly handleGameReady: HandleGameReady;
    readonly handleGameExit: HandleGameExit;
    readonly relayGameInput: RelayGameInput;
    readonly relayGameOutput: RelayGameOutput;
    readonly commandInterpreter: CommandInterpreter;

    constructor(
        settings: GameSettings,
        readonly state: ServerState = new ServerState()
    ) {
        this.loginUser = new LoginUser(state);
        this.logoutUser = new LogoutUser(state);
        this.createGame = new CreateGame(state, settings);
        this.joinGame = new JoinGame(state);
        this.leaveGame = new LeaveGame(state);
        this.handleGameReady = new HandleGameReady(state, this.joinGame);
        this.handleGameExit = new HandleGameExit(state);
        this.relayGameInput = new RelayGameInput(state);
        this.relayGameOutput = new RelayGameOutput(state, this.handleGameReady);
        this.commandInterpreter = new CommandInterpreter([
            new CreateCommand(this.createGame),
            new ListCommand(state),
            new JoinCommand(state, this.joinGame),
            new LeaveCommand(this.leaveGame),
        ]);
    }

    isLoggedIn(sessionId: string): boolean {
        return this.state.users.has(sessionId);
    }
}
