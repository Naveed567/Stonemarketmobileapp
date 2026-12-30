import { reportError } from './logger';

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
interface ErrorUtilsLike {
  getGlobalHandler?: () => GlobalHandler | undefined;
  setGlobalHandler?: (handler: GlobalHandler) => void;
}

let installed = false;

/**
 * Sends errors nobody caught (outside React rendering: timers, event
 * handlers, native callbacks) to `reportError` — the crash reporter's sink —
 * and then to React Native's own handler. Safe to call twice.
 */
export const installGlobalErrorReporting = (): void => {
  if (installed) return;
  installed = true;
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!utils?.setGlobalHandler) return;
  const previous = utils.getGlobalHandler?.();
  utils.setGlobalHandler((error, isFatal) => {
    reportError(error, { where: 'global', fatal: !!isFatal });
    previous?.(error, isFatal);
  });
};
