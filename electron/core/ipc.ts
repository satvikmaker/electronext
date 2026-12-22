import { BrowserWindow, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { contract, type AppContract } from '../../shared/contract.ts';
import type { EventName, EventPayload, RpcResult } from '../../shared/ipc.ts';
import { isAppUrl } from './env.ts';
import log from './log.ts';
import { Router, type Handlers } from './router.ts';

interface IpcContext {
  /** The window the call came from. */
  window: BrowserWindow;
}

const router = new Router<IpcContext>((path, error) => log.error(`${path} failed:`, error));

/** Implement the calls of one feature of the contract. */
export function implement<F extends keyof AppContract>(
  feature: F,
  handlers: Handlers<AppContract[F], IpcContext>,
): void {
  router.implement(feature, contract[feature], handlers);
}

/**
 * Every call arrives on this one channel, so the checks here cover all of them:
 * who is calling, whether the call exists, and whether its input is valid.
 */
export function startIpc(): void {
  ipcMain.handle('rpc', (event, path: unknown, input: unknown): RpcResult | Promise<RpcResult> => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window || !isTrusted(event)) {
      log.warn(`Refused a call from ${event.senderFrame?.url ?? 'a page that is gone'}`);
      return { ok: false, error: { code: 'FORBIDDEN', message: 'IPC is only available to the app’s own pages' } };
    }
    return router.dispatch(path, input, { window });
  });
}

/** True if a message comes from one of the app's own pages, and not from a frame inside it. */
export function isTrusted({ sender, senderFrame }: IpcMainEvent | IpcMainInvokeEvent): boolean {
  return senderFrame !== null && senderFrame === sender.mainFrame && isAppUrl(senderFrame.url);
}

/** Send an event to one window. */
export function sendTo<N extends EventName<AppContract>>(
  window: BrowserWindow,
  name: N,
  payload: EventPayload<AppContract, N>,
): void {
  if (!window.isDestroyed()) window.webContents.send('event', name, payload);
}

/** Send an event to every window. */
export function broadcast<N extends EventName<AppContract>>(
  name: N,
  payload: EventPayload<AppContract, N>,
): void {
  for (const window of BrowserWindow.getAllWindows()) sendTo(window, name, payload);
}
