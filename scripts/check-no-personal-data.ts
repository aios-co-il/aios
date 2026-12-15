// Fails when the public repository would publish personal data: a tracked data
// export (.csv, .tsv, .xlsx, .xls, .vcf), or an Israeli mobile number in a
// migration. Data fixes for one lead look the lead up by id, never by its phone.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DATA_EXPORT = /\.(?:csv|tsv|xlsx?|vcf)$/i;
const MIGRATION = /^supabase\/migrations\/.+\.sql$/;
const ISRAELI_MOBILE = /(?<!\d)(?:\+?972-?|0)5\d-?\d{7}(?!\d)/;

/** One message per tracked path that would publish personal data. */
export function findPersonalData(
  paths: Array<string>,
  read: (path: string) => string,
): Array<string> {
  return paths.flatMap((path) => {
    if (DATA_EXPORT.test(path)) {
      return [`${path}: data exports stay out of the repository`];
    }
    if (!MIGRATION.test(path)) {
      return [];
    }

    return read(path)
      .split("\n")
      .flatMap((line, index) =>
        ISRAELI_MOBILE.test(line)
          ? [`${path}:${index + 1}: phone number in a migration`]
          : [],
      );
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  const problems = findPersonalData(tracked, (path) =>
    readFileSync(path, "utf8"),
  );

  if (problems.length > 0) {
    for (const problem of problems) {
      console.error(problem);
    }
    process.exit(1);
  }
}
