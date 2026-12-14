/**
 * A connected user. For the POC a user only lives as long as its connection :
 * its id is the connection (session) id.
 */
export interface User {
    readonly id: string;
    readonly name: string;
    /** milliseconds since epoch */
    readonly tsConnected: number;
}
