import {
  isValidHttpUrl,
  normalize,
  normalizeHeader,
  readCell,
  sourceMonthFromSheet,
} from "./importCells";
import { suggestDestination } from "./suggestDestination";
import type { ImportRow } from "./types";

/** Reads every sheet of the workbook into article tasks, dropping repeats, newest month first. */
export async function readImportRows(file: File) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const parsed: Array<ImportRow> = [];
  for (const sheetName of workbook.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<Array<unknown>>(
      workbook.Sheets[sheetName],
      { header: 1, defval: "", raw: false },
    );
    parsed.push(...sheetImportRows(sheetName, rows));
  }
  return {
    rows: uniqueNewestFirst(parsed),
    sheetCount: workbook.SheetNames.length,
  };
}

/** The tasks of one sheet: the rows under its client / keyword / URL header row. */
export function sheetImportRows(
  sheetName: string,
  rows: Array<Array<unknown>>,
): Array<ImportRow> {
  const sourceMonth = sourceMonthFromSheet(sheetName);
  const headerIndex = rows.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    return (
      headers.some((value) => value.includes("לקוח")) &&
      headers.some((value) => value.includes("ביטוי")) &&
      headers.some((value) => value.includes("url") || value.includes("קישור"))
    );
  });
  if (headerIndex < 0) {
    return [];
  }
  const headers = rows[headerIndex].map((value) => normalize(value));
  const parsed: Array<ImportRow> = [];
  for (let rowIndex = headerIndex + 1; rowIndex < rows.length; rowIndex += 1) {
    const record = Object.fromEntries(
      headers.map((header, index) => [
        header || `column_${index}`,
        rows[rowIndex]?.[index] ?? "",
      ]),
    );
    const row = importRow(record, sheetName, rowIndex + 1, sourceMonth);
    if (row) {
      parsed.push(row);
    }
  }
  return parsed;
}

/** One task with its problems and suggested magazine; null for an empty row. */
function importRow(
  record: Record<string, unknown>,
  sheetName: string,
  rowNumber: number,
  sourceMonth: string,
): ImportRow | null {
  const customerName = readCell(record, ["לקוח", "customer", "client"]);
  const primaryKeyword = readCell(record, [
    "ביטוי שרוצים לחזק",
    "ביטוי",
    "keyword",
    "anchor",
  ]);
  const topic = readCell(record, ["נושא", "topic", "title"]);
  const targetUrl = readCell(record, ["url", "קישור", "כתובת"]);
  if (!customerName && !primaryKeyword && !topic && !targetUrl) {
    return null;
  }
  const errors = [
    !primaryKeyword && "חסר ביטוי עוגן",
    !targetUrl && "חסר קישור חיצוני",
    !!targetUrl && !isValidHttpUrl(targetUrl) && "כתובת URL לא תקינה",
    !sourceMonth && "לא זוהה חודש בשם הגיליון",
  ].filter((error): error is string => Boolean(error));
  const suggestion = suggestDestination({
    customerName,
    primaryKeyword,
    topic,
  });
  return {
    customerName,
    primaryKeyword,
    topic,
    targetUrl,
    sheetName,
    rowNumber,
    sourceMonth,
    errors,
    ...suggestion,
  };
}

/** The first task per target URL, keyword and topic, sorted by month, newest first. */
function uniqueNewestFirst(parsed: Array<ImportRow>) {
  const seen = new Set<string>();
  const unique = parsed.filter((row) => {
    const key =
      `${row.targetUrl}|${row.primaryKeyword}|${row.topic}`.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
  unique.sort((a, b) => b.sourceMonth.localeCompare(a.sourceMonth));
  return unique;
}
