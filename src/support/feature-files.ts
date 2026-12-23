import fs from 'node:fs';
import path from 'node:path';

/**
 * Recursively collects every `.feature` file under `featuresDir`, returning
 * sorted POSIX-normalised paths relative to `featuresDir` to match Cucumber's
 * `features/**\/*.feature` glob discovery.
 */
export function collectFeatureFiles(featuresDir: string): string[] {
  if (!fs.existsSync(featuresDir)) {
    return [];
  }

  const collected: string[] = [];

  function visit(currentDir: string): void {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        visit(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.feature')) {
        collected.push(path.relative(featuresDir, fullPath).replaceAll('\\', '/'));
      }
    }
  }

  visit(featuresDir);
  return collected.sort();
}
