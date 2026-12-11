import { describe, expect, it } from "vitest";
import { sheetImportRows } from "./importWorkbook";

const header = ["לקוח", "ביטוי שרוצים לחזק", "נושא", "קישור"];

describe("sheetImportRows", () => {
  it("reads the rows under the header with their month and magazine", () => {
    const rows = sheetImportRows("חודש 3", [
      ["כותרת הגיליון"],
      header,
      ["מרפאת שיניים", "השתלות שיניים", "מדריך", "https://example.co.il"],
      ["", "", "", ""],
    ]);

    expect(rows).toEqual([
      {
        customerName: "מרפאת שיניים",
        primaryKeyword: "השתלות שיניים",
        topic: "מדריך",
        targetUrl: "https://example.co.il",
        sheetName: "חודש 3",
        rowNumber: 3,
        sourceMonth: `${new Date().getFullYear()}-03-01`,
        errors: [],
        siteKey: "site-05",
        category: "רפואת שיניים",
      },
    ]);
  });

  it("lists what a row is missing", () => {
    const [row] = sheetImportRows("גיליון", [header, ["לקוח", "", "", "x"]]);

    expect(row.errors).toEqual([
      "חסר ביטוי עוגן",
      "כתובת URL לא תקינה",
      "לא זוהה חודש בשם הגיליון",
    ]);
  });

  it("skips a sheet without the header row", () => {
    expect(sheetImportRows("חודש 1", [["a", "b"]])).toEqual([]);
  });
});
