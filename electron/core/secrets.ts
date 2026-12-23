import { safeStorage } from 'electron';
import { z } from 'zod';
import { IpcError } from '../../shared/ipc.ts';
import { implement } from './ipc.ts';
import type { JsonFile } from './json-file.ts';
import { openUserData } from './user-data.ts';

let file: JsonFile<Record<string, string>>;

export function initSecrets(): void {
  file = openUserData('secrets.json', z.record(z.string(), z.base64()), {});

  implement('secrets', {
    has: (key) => Object.hasOwn(file.value, key),
    set: ({ key, value }) => setSecret(key, value),
    remove: (key) => {
      const { [key]: _removed, ...rest } = file.value;
      file.set(rest);
    },
  });
}

async function setSecret(key: string, value: string): Promise<void> {
  const encrypted = (await safeStorage.isAsyncEncryptionAvailable()) && (await safeStorage.encryptStringAsync(value));
  // On Linux without a secret service, Chromium encrypts with a key that is published
  // in its source code and marks the result with "v10". That protects nothing.
  if (!encrypted || (process.platform === 'linux' && encrypted.toString('latin1', 0, 3) === 'v10')) {
    throw new IpcError('UNAVAILABLE', 'The system keychain is not available, so the secret was not saved');
  }
  file.set({ ...file.value, [key]: encrypted.toString('base64') });
}

/** Read a secret, for example to call an API from electron/features. No IPC call exposes this. */
export async function getSecret(key: string): Promise<string | null> {
  const encrypted = Object.hasOwn(file.value, key) ? file.value[key] : undefined;
  if (encrypted === undefined) return null;
  const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(Buffer.from(encrypted, 'base64'));
  // The system has a new key. Unless the secret was changed in the meantime, store it with that one.
  if (shouldReEncrypt && file.value[key] === encrypted) await setSecret(key, result);
  return result;
}
