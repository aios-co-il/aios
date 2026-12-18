/* eslint-disable @typescript-eslint/no-explicit-any -- spreadsheet rows are untyped */
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { autoDetectLeadImportField } from "@/lib/leadFields";
import { isUpdateColumn, type FieldMapping, type SheetRow } from "./types";

/** The rows of a CSV or Excel file; any other file is an error. */
export async function parseLeadFile(file: File): Promise<Array<SheetRow>> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "csv") {
    const text = await file.text();
    const parsed = Papa.parse<any>(text, {
      header: true,
      skipEmptyLines: true,
    });
    return parsed.data || [];
  } else if (extension === "xlsx" || extension === "xls") {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {
      type: "array",
      cellFormula: true,
      cellNF: true,
      cellText: true,
    });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(firstSheet, {
      defval: "",
      raw: true,
    });

    // Normalize column names by trimming whitespace
    return data.map((row: any) => {
      const normalized: Record<string, any> = {};
      Object.entries(row).forEach(([key, value]) => {
        normalized[key.trim()] = value;
      });
      return normalized;
    });
  }

  throw new Error("פורמט קובץ לא נתמך. יש להעלות CSV או Excel");
}

/** The field each column most likely fills, from its name and first 40 values. */
export function autoDetectMappings(
  data: Array<SheetRow>,
  columns: Array<string>,
): Array<FieldMapping> {
  return columns.map((col) => {
    if (isUpdateColumn(col)) {
      return { csvColumn: col, systemField: "updates" };
    }
    const samples = data
      .slice(0, 40)
      .map((row: any) => row[col])
      .filter(
        (val: any) =>
          val !== undefined && val !== null && String(val).trim() !== "",
      )
      .map((val: any) => String(val).trim());
    const detectedField = autoDetectLeadImportField(col, samples);
    return { csvColumn: col, systemField: detectedField };
  });
}
