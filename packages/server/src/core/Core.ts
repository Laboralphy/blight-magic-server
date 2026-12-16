import { CommandInterpreter } from './commands/CommandInterpreter';
import { CreateCommand } from './commands/CreateCommand';
import { JoinCommand } from './commands/JoinCommand';
import { LeaveCommand } from './commands/LeaveCommand';
import { ListCommand } from './commands/ListCommand';
import { LoginUser } from './session/LoginUser';
import { LogoutUser } from './session/LogoutUser';
import { PlacePlayer } from './session/PlacePlayer';
import { ServerState } from './ServerState';
import { CreateZone } from './zones/CreateZone';
import { HandleZoneExit } from './zones/HandleZoneExit';
import { HandleZoneReady } from './zones/HandleZoneReady';
import { JoinZone } from './zones/JoinZone';
import { LeaveZone } from './zones/LeaveZone';
import { OpenEntryZone } from './zones/OpenEntryZone';
import { RelayZoneEvent } from './zones/RelayZoneEvent';
import { RelayZoneOutput } from './zones/RelayZoneOutput';
import { StopZones } from './zones/StopZones';
import type { ZoneSettings } from './ZoneSettings';

/**
 * The functional core, wired : every use case, over one shared state.
 * Use cases change the state and return the effects to perform ; they never do I/O.
 * They throw a DomainError before changing anything when a request is refused.
 */
export class Core {
    readonly placePlayer: PlacePlayer;
    readonly loginUser: LoginUser;
    readonly logoutUser: LogoutUser;
    readonly openEntryZone: OpenEntryZone;
    readonly createZone: CreateZone;
    readonly joinZone: JoinZone;
    readonly leaveZone: LeaveZone;
    readonly handleZoneReady: HandleZoneReady;
    readonly handleZoneExit: HandleZoneExit;
    readonly relayZoneEvent: RelayZoneEvent;
    readonly relayZoneOutput: RelayZoneOutput;
    readonly stopZones: StopZones;
    readonly commandInterpreter: CommandInterpreter;

    constructor(
        settings: ZoneSettings,
        readonly state: ServerState = new ServerState()
    ) {
        this.placePlayer = new PlacePlayer(state);
        this.loginUser = new LoginUser(state, this.placePlayer);
        this.logoutUser = new LogoutUser(state);
        this.openEntryZone = new OpenEntryZone(state, settings);
        this.createZone = new CreateZone(state, settings);
        this.joinZone = new JoinZone(state);
        this.leaveZone = new LeaveZone(state);
        this.handleZoneReady = new HandleZoneReady(state);
        this.handleZoneExit = new HandleZoneExit(state, this.openEntryZone);
        this.relayZoneEvent = new RelayZoneEvent(state);
        this.relayZoneOutput = new RelayZoneOutput(state, this.handleZoneReady);
        this.stopZones = new StopZones(state);
        this.commandInterpreter = new CommandInterpreter([
            new CreateCommand(this.createZone),
            new ListCommand(state),
            new JoinCommand(this.joinZone),
            new LeaveCommand(this.leaveZone),
        ]);
    }

    isLoggedIn(sessionId: string): boolean {
        return this.state.users.has(sessionId);
    }
}
