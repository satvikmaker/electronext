'use client';

import { useEffect, useState } from 'react';
import { reportError } from './report-error';

interface QueryState<T> {
  data: T | undefined;
  error: Error | undefined;
}

/**
 * Load data from the main process and reload it when an event says it changed:
 *
 *   const { data: notes } = useQuery(api.notes.list, { search }, api.notes.onChanged);
 *
 * The last data stays on screen while new data loads, so lists do not flicker.
 * A failure is logged here; showing `error` is up to the component.
 */
export function useQuery<Input, Output>(
  call: (input: Input) => Promise<Output>,
  input: Input,
  onChanged?: (listener: () => void) => () => void,
): QueryState<Output> {
  const [state, setState] = useState<QueryState<Output>>({ data: undefined, error: undefined });
  // Callers pass a new object on every render. Only different contents count as a change.
  const [currentInput, setCurrentInput] = useState(input);
  if (JSON.stringify(input) !== JSON.stringify(currentInput)) setCurrentInput(input);

  useEffect(() => {
    let latest = 0;
    const load = () => {
      const request = ++latest;
      call(currentInput).then(
        (data) => {
          if (request === latest) setState({ data, error: undefined });
        },
        (error: Error) => {
          reportError(error);
          if (request === latest) setState((previous) => ({ ...previous, error }));
        },
      );
    };
    load();
    const unsubscribe = onChanged?.(load);
    return () => {
      latest = -1;
      unsubscribe?.();
    };
  }, [call, currentInput, onChanged]);

  return state;
}
