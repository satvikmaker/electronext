interface Report {
  date: string;
  processor: string;
  cores: number;
  launches: number;
  results: Record<string, { appBytes: number; installerBytes: number; ownBytes: number; firstPaint: number[]; firstLaunch: number[]; memoryBytes: number[] }>;
}

/** The files that bench/measure.ts wrote on GitHub's runners, unchanged. */
const files = import.meta.glob<Report>('./bench-*.json', { eager: true, import: 'default' });
const reports = Object.entries({ linux: 'Linux', darwin: 'macOS', win32: 'Windows' }).flatMap(([platform, system]) => {
  const report = files[`./bench-${platform}.json`];
  return report ? [{ system, report }] : [];
});

function median(values: number[]): number {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

function summarize(times: number[]) {
  return { median: Math.round(median(times)), fastest: Math.round(Math.min(...times)), slowest: Math.round(Math.max(...times)) };
}

const megabytes = (bytes: number) => (bytes ? Math.round(bytes / 1e6) : null);

export const benchmarks = reports.map(({ system, report }) => ({
  system,
  date: report.date,
  machine: `${report.processor}, ${report.cores} cores`,
  launches: report.launches,
  apps: Object.entries(report.results).map(([name, result]) => ({
    name,
    firstPaint: summarize(result.firstPaint),
    firstLaunch: summarize(result.firstLaunch),
    installer: megabytes(result.installerBytes),
    installed: megabytes(result.appBytes),
    own: Math.round(result.ownBytes / 1e5) / 10,
    memory: megabytes(median(result.memoryBytes)),
  })),
}));

export const measuredOn = reports.map(({ report }) => report.date).toSorted().at(-1)!;
