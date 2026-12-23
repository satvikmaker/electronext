import { z } from 'zod';
import { IpcError, type Call, type Contract, type ErrorCode, type RpcResult } from '../../shared/ipc.ts';

/** The calls of one feature, as functions. Leaving one out is a compile error. */
export type Handlers<F extends Contract[string], Context> = {
  [M in keyof F as F[M] extends Call ? M : never]: F[M] extends Call<infer Input, infer Output>
    ? (input: z.output<Input>, context: Context) => Output | Promise<Output>
    : never;
};

type Handler<Context> = (input: unknown, context: Context) => unknown;

/** Finds the handler for a call, validates the input and turns errors into results. */
export class Router<Context> {
  #routes = new Map<string, { input: z.ZodType; handler: Handler<Context> }>();
  #onError: (path: string, error: unknown) => void;

  constructor(onError: (path: string, error: unknown) => void) {
    this.#onError = onError;
  }

  implement<F extends Contract[string]>(name: string, feature: F, handlers: Handlers<F, Context>): void {
    for (const [method, handler] of Object.entries(handlers)) {
      const definition = feature[method];
      if (definition?.kind !== 'call') throw new Error(`${name}.${method} is not a call in the contract`);
      this.#routes.set(`${name}.${method}`, {
        input: definition.input,
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `dispatch` only passes on what `input` above has accepted.
        handler: handler as Handler<Context>,
      });
    }
  }

  async dispatch(path: unknown, input: unknown, context: Context): Promise<RpcResult> {
    const route = typeof path === 'string' ? this.#routes.get(path) : undefined;
    if (!route) return failure('NOT_FOUND', `Unknown call: ${String(path)}`);

    const parsed = route.input.safeParse(input);
    if (!parsed.success) {
      return failure('INVALID_INPUT', `${String(path)}: ${z.prettifyError(parsed.error)}`);
    }

    try {
      return { ok: true, data: await route.handler(parsed.data, context) };
    } catch (error) {
      if (error instanceof IpcError) return failure(error.code, error.message);
      this.#onError(String(path), error);
      return failure('INTERNAL', error instanceof Error ? error.message : String(error));
    }
  }
}

function failure(code: ErrorCode, message: string): RpcResult {
  return { ok: false, error: { code, message } };
}
