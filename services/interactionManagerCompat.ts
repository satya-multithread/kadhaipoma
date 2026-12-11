/**
 * React Native 0.87+ removed InteractionManager, but the CometChat UI Kit's composer (through 5.5.x at least) still
 * calls it when sending on iOS, so tapping send would throw there. This puts back a minimal one before the kit
 * loads (index.ts). Delete it once the kit stops calling InteractionManager. Does nothing where it still exists.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
type Task = (() => unknown) | { gen?: () => unknown } | undefined;

const ReactNative = require('react-native') as Record<string, unknown>;

function missing(): boolean {
  try {
    return !ReactNative.InteractionManager;
  } catch {
    return true; // in development the removed export throws when read
  }
}

if (missing()) {
  Object.defineProperty(ReactNative, 'InteractionManager', {
    configurable: true,
    get: () => ({
      runAfterInteractions: (task: Task) => {
        const run = () => (typeof task === 'function' ? task() : task?.gen?.());
        let settle: () => void = () => undefined;
        const ran = new Promise<void>((resolve) => {
          settle = resolve;
        });
        const timer = setTimeout(() => {
          run();
          settle();
        }, 0);
        return {
          then: (onResolve?: () => void, onReject?: (e: unknown) => void) => ran.then(onResolve, onReject),
          done: (onDone?: () => void) => {
            ran.then(onDone);
          },
          cancel: () => clearTimeout(timer),
        };
      },
      createInteractionHandle: () => 0,
      clearInteractionHandle: () => undefined,
      setDeadline: () => undefined,
      addListener: () => ({ remove: () => undefined }),
    }),
  });
}

export {};
