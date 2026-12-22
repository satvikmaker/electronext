import { api } from './api';

/** Write an error to the app's log file, next to those of the main process. */
export function reportError(problem: unknown): void {
  const { message, stack } = problem instanceof Error ? problem : new Error(String(problem));
  // If this fails too, it stops here: reporting it again would never end.
  api.app.reportError({ message, ...(stack && { stack }) }).catch(console.error);
}
