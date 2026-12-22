import { z } from 'zod';
import type { broadcast, implement } from '../../electron/core/ipc.ts';
import type { Handlers } from '../../electron/core/router.ts';
import { call, createClient, event, type Call, type Client, type Event, type Transport } from '../../shared/ipc.ts';

/**
 * What the compiler has to refuse. These functions are never called: an
 * `@ts-expect-error` with nothing to complain about fails `npm run typecheck`.
 */

const contract = {
  math: {
    pi: call(z.void()).returns<number>(),
    half: call(z.object({ value: z.number(), unit: z.string().exactOptional() })).returns<number>(),
    reset: call(z.void()).returns<void>(),
    onResult: event<number>(),
    onReset: event(),
  },
};

export async function calls({ math }: Client<typeof contract>) {
  await math.pi();
  // @ts-expect-error There is no input to pass.
  await math.pi(3);

  const half: number = await math.half({ value: 1 });
  // @ts-expect-error The input is missing.
  await math.half();
  // @ts-expect-error An optional field can be left out, but not be undefined.
  await math.half({ value: 1, unit: undefined });
  // @ts-expect-error The output is a number, and not `any`.
  const text: string = await math.half({ value: 1 });
  return { half, text };
}

export function events({ math }: Client<typeof contract>) {
  math.onReset(() => {});
  math.onResult((result) => result.toFixed());
  // @ts-expect-error The payload is a number, and not `any`.
  math.onResult((result: string) => result);
  // @ts-expect-error This event has no payload.
  math.onReset((payload: number) => payload);
}

export function names(transport: Transport) {
  createClient<typeof contract>(transport);
  // @ts-expect-error The client would send this event's listener as the input of a call.
  createClient<{ math: { result: Event<number> } }>(transport);
  // @ts-expect-error The client would subscribe instead of calling.
  createClient<{ math: { onCall: Call<z.ZodString, number> } }>(transport);
}

type MathHandlers = Handlers<typeof contract.math, null>;

export const handlers: MathHandlers = {
  pi: () => 3,
  half: async ({ value }) => value / 2,
  reset: () => {},
};
// @ts-expect-error `half` and `reset` are missing.
export const incomplete: MathHandlers = { pi: () => 3 };
// @ts-expect-error The contract promises a number.
export const wrongOutput: MathHandlers = { ...handlers, pi: () => '3' };
// @ts-expect-error A call that returns nothing should not hand something to the page.
export const unexpectedOutput: MathHandlers = { ...handlers, reset: () => 3 };
// @ts-expect-error Events are sent, not implemented.
export const eventHandler: MathHandlers = { ...handlers, onReset: () => {} };

export function mainProcess(on: typeof implement, send: typeof broadcast) {
  // @ts-expect-error `update` is missing.
  on('settings', {});
  // @ts-expect-error The payload is incomplete.
  send('settings.onChanged', { theme: 'dark' });
  // @ts-expect-error A call is not an event.
  send('settings.update', {});
}
