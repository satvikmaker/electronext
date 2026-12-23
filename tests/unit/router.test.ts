import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { Router } from '../../electron/core/router.ts';
import { call, createClient, event, IpcError, type Transport } from '../../shared/ipc.ts';

const contract = {
  math: {
    half: call(z.object({ value: z.number() })).returns<number>(),
    fail: call(z.enum(['known', 'unknown'])).returns<void>(),
    onResult: event<number>(),
  },
};

function setup() {
  const errors: string[] = [];
  const router = new Router<{ user: string }>((path) => errors.push(path));
  router.implement('math', contract.math, {
    half: ({ value }) => value / 2,
    fail: (kind) => {
      throw kind === 'known' ? new IpcError('NOT_FOUND', 'no such thing') : new Error('bug');
    },
  });

  const listeners = new Set<(payload: unknown) => void>();
  const transport: Transport = {
    invoke: (path, input) => router.dispatch(path, input, { user: 'test' }),
    subscribe: (_name, listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { api: createClient<typeof contract>(transport), router, errors, listeners };
}

test('a call reaches its handler and returns the result', async () => {
  assert.equal(await setup().api.math.half({ value: 8 }), 4);
});

test('input that does not match the schema never reaches the handler', async () => {
  const { api, errors } = setup();
  // @ts-expect-error The compiler objects too; this is what a compromised page could send.
  await assert.rejects(api.math.half({ value: '8' }), { name: 'IpcError', code: 'INVALID_INPUT' });
  assert.deepEqual(errors, [], 'bad input is the caller’s mistake, not worth logging');
});

test('an IpcError keeps its code, any other error is logged and reported as INTERNAL', async () => {
  const { api, errors } = setup();
  await assert.rejects(api.math.fail('known'), { code: 'NOT_FOUND', message: 'no such thing' });
  await assert.rejects(api.math.fail('unknown'), { code: 'INTERNAL', message: 'bug' });
  assert.deepEqual(errors, ['math.fail']);
});

test('unknown calls are refused, including names inherited from Object', async () => {
  const { router } = setup();
  for (const path of ['math.nope', 'math.constructor', '__proto__.toString', 42, undefined]) {
    const result = await router.dispatch(path, undefined, { user: 'test' });
    assert.equal(result.ok, false, String(path));
  }
});

test('events subscribe and unsubscribe', () => {
  const { api, listeners } = setup();
  const received: number[] = [];
  const stop = api.math.onResult((value) => received.push(value));
  listeners.forEach((listener) => listener(1));
  stop();
  listeners.forEach((listener) => listener(2));
  assert.deepEqual(received, [1]);
});

test('client methods are stable, so they can be used as hook dependencies', () => {
  const { api } = setup();
  assert.equal(api.math.half, api.math.half);
});
