import type { z } from 'zod';

/** A request the renderer makes and the main process answers. */
export interface Call<Input extends z.ZodType = z.ZodType, Output = unknown> {
  readonly kind: 'call';
  readonly input: Input;
  /** Exists only for the type checker. */
  readonly output?: Output;
}

/** A message the main process pushes to windows. */
export interface Event<Payload = unknown> {
  readonly kind: 'event';
  /** Exists only for the type checker. */
  readonly payload?: Payload;
}

export type Contract = Record<string, Record<string, Call | Event>>;

/** `call(schema).returns<T>()`: the input is validated at runtime, the output by the compiler. */
export function call<Input extends z.ZodType>(input: Input) {
  return { returns: <Output>(): Call<Input, Output> => ({ kind: 'call', input }) };
}

export function event<Payload = void>(): Event<Payload> {
  return { kind: 'event' };
}

type CallFn<Input, Output> = undefined extends Input
  ? (input?: Input) => Promise<Output>
  : (input: Input) => Promise<Output>;

/** What the renderer sees: async functions for calls, subscribe functions for events. */
export type Client<C extends Contract> = {
  readonly [F in keyof C]: {
    readonly [M in keyof C[F]]: C[F][M] extends Call<infer I, infer O>
      ? CallFn<z.input<I>, O>
      : C[F][M] extends Event<infer P>
        ? (listener: (payload: P) => void) => () => void
        : never;
  };
};

/** `'notes.onChanged' | 'updater.onState' | …` */
export type EventName<C extends Contract> = {
  [F in keyof C & string]: {
    [M in keyof C[F] & string]: C[F][M] extends Event ? `${F}.${M}` : never;
  }[keyof C[F] & string];
}[keyof C & string];

export type EventPayload<C extends Contract, N extends string> = N extends `${infer F}.${infer M}`
  ? C[F][M] extends Event<infer P>
    ? P
    : never
  : never;

export type ErrorCode = 'INVALID_INPUT' | 'NOT_FOUND' | 'UNAVAILABLE' | 'FORBIDDEN' | 'INTERNAL';

/** An error that keeps its code on the way from the main process to the renderer. */
export class IpcError extends Error {
  override readonly name = 'IpcError';
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export type RpcResult =
  | { ok: true; data: unknown }
  | { ok: false; error: { code: ErrorCode; message: string } };

/** The two functions of the preload that the client is built on. */
export interface Transport {
  invoke(path: string, input: unknown): Promise<RpcResult>;
  subscribe(name: string, listener: (payload: unknown) => void): () => void;
}

/** Events are named `on…` and calls are not: the client has only the name to tell them apart. */
type Named<C> = {
  [F in keyof C]: { [M in keyof C[F]]: M extends `on${Capitalize<string>}` ? Event : Call };
};

/** Turn a transport into a typed client. */
export function createClient<C extends Contract & Named<C>>(transport: Transport): Client<C> {
  const method = (path: string, isEvent: boolean) =>
    isEvent
      ? (listener: (payload: unknown) => void) => transport.subscribe(path, listener)
      : async (input?: unknown) => {
          const result = await transport.invoke(path, input);
          if (!result.ok) throw new IpcError(result.error.code, result.error.message);
          return result.data;
        };

  // Cached so that `api.notes.list` is the same function on every render.
  const cache = new Map<string, ReturnType<typeof method>>();
  const feature = (name: string) =>
    new Proxy({}, {
      get(_target, key) {
        if (typeof key !== 'string') return undefined;
        const path = `${name}.${key}`;
        let fn = cache.get(path);
        if (!fn) cache.set(path, (fn = method(path, /^on[A-Z]/.test(key))));
        return fn;
      },
    });

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- A proxy makes up its members as they are read, so there is nothing to check.
  return new Proxy({}, {
    get: (_target, key) => (typeof key === 'string' ? feature(key) : undefined),
  }) as Client<C>;
}
