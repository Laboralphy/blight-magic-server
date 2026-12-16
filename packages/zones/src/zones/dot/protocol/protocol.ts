/**
 * Everything the dot zone and the client agree on : the contract, and the data it carries.
 * Shared with the web client through `@blight/zones/dot/protocol` : it must stay browser-safe,
 * so it imports only zod, @blight/protocol and its own files.
 */
export * from './Direction';
export * from './DotState';
export * from './DotContract';
