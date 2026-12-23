import { safeStorage } from 'electron';
import { z } from 'zod';
import { IpcError } from '../../shared/ipc.ts';
import { implement } from './ipc.ts';
import type { JsonFile } from './json-file.ts';
import log from './log.ts';
import { openUserData } from './user-data.ts';

let file: JsonFile<Record<string, string>>;

export function initSecrets(): void {
  file = openUserData('secrets.json', z.record(z.string(), z.base64()), {});

  implement('secrets', {
    has: (key) => Object.hasOwn(file.value, key),
    set: async ({ key, value }) => store(key, await encrypt(value)),
    remove: (key) => {
      const { [key]: _removed, ...rest } = file.value;
      file.set(rest);
    },
  });
}

function store(key: string, encrypted: string): void {
  file.set({ ...file.value, [key]: encrypted });
}

async function encrypt(value: string): Promise<string> {
  const encrypted = (await safeStorage.isAsyncEncryptionAvailable()) && (await safeStorage.encryptStringAsync(value));
  // On Linux without a secret service, Chromium encrypts with a key that is published
  // in its source code and marks the result with "v10". That protects nothing.
  if (!encrypted || (process.platform === 'linux' && encrypted.toString('latin1', 0, 3) === 'v10')) {
    throw new IpcError('UNAVAILABLE', 'The system keychain is not available, so the secret was not saved');
  }
  return encrypted.toString('base64');
}

/** Read a secret, for example to call an API from electron/features. No IPC call exposes this. */
export async function getSecret(key: string): Promise<string | null> {
  const encrypted = Object.hasOwn(file.value, key) ? file.value[key] : undefined;
  if (encrypted === undefined) return null;
  const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(Buffer.from(encrypted, 'base64'));
  if (shouldReEncrypt) await renew(key, encrypted, result);
  return result;
}

/** The system has a new key, so store the secret with that one. The old one still works if this fails. */
async function renew(key: string, old: string, value: string): Promise<void> {
  try {
    const encrypted = await encrypt(value);
    // Someone may have changed or removed it in the meantime.
    if (file.value[key] === old) store(key, encrypted);
  } catch (error) {
    log.warn(`Could not encrypt ${key} with the new key of the system:`, error);
  }
}
