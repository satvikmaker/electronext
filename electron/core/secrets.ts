import path from 'node:path';
import { app, safeStorage } from 'electron';
import { z } from 'zod';
import { IpcError } from '../../shared/ipc.ts';
import { implement } from './ipc.ts';
import { JsonFile } from './json-file.ts';
import log from './log.ts';

let file: JsonFile<Record<string, string>>;

export function initSecrets(): void {
  file = new JsonFile(
    path.join(app.getPath('userData'), 'secrets.json'),
    z.record(z.string(), z.base64()),
    {},
    (error) => log.error('secrets.json was unreadable and has been reset:', error),
  );

  implement('secrets', {
    has: (key) => key in file.value,
    set: ({ key, value }) => setSecret(key, value),
    remove: (key) => {
      const { [key]: _removed, ...rest } = file.value;
      file.set(rest);
    },
  });
}

async function setSecret(key: string, value: string): Promise<void> {
  // Refusing is the point: a fallback that stores the text readably would look
  // the same to the caller, who would never learn that it was not protected.
  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new IpcError('UNAVAILABLE', 'The system keychain is not available, so the secret was not saved');
  }
  const encrypted = await safeStorage.encryptStringAsync(value);
  file.set({ ...file.value, [key]: encrypted.toString('base64') });
}

/** Read a secret. For the main process only: no IPC call exposes this. */
export async function getSecret(key: string): Promise<string | null> {
  const encrypted = file.value[key];
  if (encrypted === undefined) return null;
  const { result } = await safeStorage.decryptStringAsync(Buffer.from(encrypted, 'base64'));
  return result;
}
