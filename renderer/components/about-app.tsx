'use client';

import { api } from '@/lib/api';
import { useQuery } from '@/lib/use-query';

export function AboutApp() {
  const { data: info } = useQuery(api.app.info, undefined);
  if (!info) return <div className="h-28" />;

  const rows = Object.entries({ [info.name]: info.version, Electron: info.versions.electron, Chromium: info.versions.chrome, 'Node.js': info.versions.node });
  return (
    <dl className="selectable grid grid-cols-[auto_1fr] gap-x-8 gap-y-1 px-4 py-3">
      {rows.map(([name, version]) => (
        <div key={name} className="contents">
          <dt className="text-quiet">{name}</dt>
          <dd className="font-mono text-xs leading-5">{version}</dd>
        </div>
      ))}
    </dl>
  );
}
