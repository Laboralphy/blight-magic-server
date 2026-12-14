import type { ChildToParent, ParentToChild } from '@blight/protocol';

/**
 * The IPC channel of a zone process with the main process
 */
export interface IParentChannel {
    /** validated messages from the main process */
    onMessage(handler: (message: ParentToChild) => void): void;
    /** called once when the main process goes away : the zone must not survive it */
    onParentGone(handler: () => void): void;
    post(message: ChildToParent): void;
}
