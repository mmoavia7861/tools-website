/**
 * Shared batch limits for PDF tools that process several files in one run
 * (Compress PDF, Rotate PDF). Everything still runs in the browser; the
 * caps exist so a phone or low-memory laptop is not handed more work than
 * it can finish. Files over a cap are named with the reason, never
 * silently dropped.
 */

export interface BatchFileMeta {
  name: string;
  size: number;
}

export interface BatchSelection<T extends BatchFileMeta> {
  accepted: T[];
  skipped: string[];
}

export function selectBatchFiles<T extends BatchFileMeta>(
  incoming: T[],
  alreadyAccepted: T[],
  maxFiles: number,
  maxFileBytes: number,
  maxTotalBytes: number
): BatchSelection<T> {
  const accepted = [...alreadyAccepted];
  const skipped: string[] = [];
  let total = accepted.reduce((sum, file) => sum + file.size, 0);
  for (const file of incoming) {
    if (accepted.length >= maxFiles) {
      skipped.push(`${file.name}: skipped — one batch holds up to ${maxFiles} PDFs.`);
    } else if (file.size > maxFileBytes) {
      skipped.push(
        `${file.name}: skipped — ${(file.size / 1024 / 1024).toFixed(1)} MB is over the ${Math.round(maxFileBytes / 1024 / 1024)} MB per-file limit.`
      );
    } else if (total + file.size > maxTotalBytes) {
      skipped.push(
        `${file.name}: skipped — the batch would pass ${Math.round(maxTotalBytes / 1024 / 1024)} MB in total.`
      );
    } else {
      accepted.push(file);
      total += file.size;
    }
  }
  return { accepted, skipped };
}

/** Make output names unique inside one ZIP: a.pdf, a-2.pdf, a-3.pdf … */
export function uniqueOutputNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map(name => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    if (count === 1) return name;
    const dot = name.lastIndexOf('.');
    return dot > 0 ? `${name.slice(0, dot)}-${count}${name.slice(dot)}` : `${name}-${count}`;
  });
}
