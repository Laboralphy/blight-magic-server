import type { GameSummary } from '@blight/protocol';
import type { Effect } from './Effect';
import { Game } from './Game';
import type { User } from './User';

/**
 * Everything the main process knows : users, games, and who plays where.
 * Mutable, but only the core changes it. It keeps its own invariants :
 *  - a player is in at most one game ;
 *  - a game closes when its last player leaves ;
 *  - only running games can be listed or joined.
 */
export class ServerState {
    /** sessionId → user */
    readonly users = new Map<string, User>();
    /** every game whose process exists, starting and closing ones included */
    readonly games = new Map<string, Game>();
    /** userId → the game it plays : O(1) on the input hot path */
    private readonly playerGames = new Map<string, Game>();
    private lastGameId = 0;

    findUserByName(name: string): User | undefined {
        const lowerName = name.toLowerCase();
        for (const user of this.users.values()) {
            if (user.name.toLowerCase() === lowerName) {
                return user;
            }
        }
        return undefined;
    }

    openGame(type: string, name: string, creatorId: string): Game {
        const game = new Game(String(++this.lastGameId), type, name, creatorId);
        this.games.set(game.id, game);
        return game;
    }

    runningGame(gameId: string): Game | undefined {
        const game = this.games.get(gameId);
        return game?.running ? game : undefined;
    }

    listGames(): GameSummary[] {
        return [...this.games.values()].filter((g) => g.running).map((g) => g.summary());
    }

    gameOf(userId: string): Game | undefined {
        return this.playerGames.get(userId);
    }

    addPlayer(game: Game, user: User): Effect[] {
        game.players.set(user.id, user.name);
        this.playerGames.set(user.id, game);
        return [{ type: 'game.addPlayer', gameId: game.id, userId: user.id, name: user.name }];
    }

    /**
     * Take a user out of its game, if any ; the game closes if it was its last player
     */
    removePlayer(userId: string): Effect[] {
        const game = this.playerGames.get(userId);
        if (!game) {
            return [];
        }
        game.players.delete(userId);
        this.playerGames.delete(userId);
        const effects: Effect[] = [{ type: 'game.removePlayer', gameId: game.id, userId }];
        return [...effects, ...this.closeIfEmpty(game)];
    }

    closeIfEmpty(game: Game): Effect[] {
        if (game.status === 'closing' || game.players.size > 0) {
            return [];
        }
        game.status = 'closing';
        return [{ type: 'game.shutdown', gameId: game.id }];
    }

    /**
     * The process of a game is gone : forget the game and its players
     */
    removeGame(gameId: string): Game | undefined {
        const game = this.games.get(gameId);
        if (game) {
            this.games.delete(gameId);
            for (const userId of game.players.keys()) {
                this.playerGames.delete(userId);
            }
        }
        return game;
    }
}
