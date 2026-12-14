import type { ChildToParent, ParentToChild } from '@blight/protocol';
import type { IParentChannel } from '../../src/child/IParentChannel';

/**
 * Stands for the main process : deliver() plays a message from it, `posted` records the replies
 */
export class FakeParentChannel implements IParentChannel {
    readonly posted: ChildToParent[] = [];
    private handler: ((message: ParentToChild) => void) | undefined;
    private parentGone: (() => void) | undefined;

    onMessage(handler: (message: ParentToChild) => void): void {
        this.handler = handler;
    }

    onParentGone(handler: () => void): void {
        this.parentGone = handler;
    }

    post(message: ChildToParent): void {
        this.posted.push(message);
    }

    deliver(message: ParentToChild): void {
        this.handler!(message);
    }

    disconnect(): void {
        this.parentGone!();
    }
}
