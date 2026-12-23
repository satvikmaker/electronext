const marker = /^\s*(?:\/\/|#|\{\/\*|<!--)\s*#(region|endregion)\b\s*([\w-]*)/;

/**
 * Resolve the `#region <feature>` … `#endregion` blocks of a file: keep the
 * contents of those that are wanted, drop the rest, and drop every marker. A name
 * that is not a feature, such as `electronext`, is for what only this repository needs.
 */
export function resolveRegions(source: string, isWanted: (feature: string) => boolean): string {
  const kept: string[] = [];
  let region: { feature: string; line: number } | undefined;

  source.split('\n').forEach((line, index) => {
    const [, kind, feature = ''] = marker.exec(line) ?? [];
    if (kind === 'region') {
      if (region) throw new Error(`Line ${index + 1}: region "${feature}" starts inside "${region.feature}"`);
      region = { feature, line: index + 1 };
    } else if (kind === 'endregion') {
      if (!region) throw new Error(`Line ${index + 1}: #endregion without a #region`);
      region = undefined;
    } else if (!region || isWanted(region.feature)) {
      kept.push(line);
    }
  });

  if (region) throw new Error(`Line ${region.line}: region "${region.feature}" is never closed`);
  // Two blank lines are left where a block between blank lines was dropped.
  return kept.join('\n').replace(/\n{3,}/g, '\n\n');
}
