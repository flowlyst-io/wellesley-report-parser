import { describe, expect, it } from "vitest";
import { BUDGET_REPORT_COLUMNS, INQUIRY_COLUMNS, PO_REPORT_COLUMNS } from "./constants.ts";
import { detectReport } from "./detect.ts";

describe("detectReport", () => {
  it("names each report from its required columns", () => {
    expect(detectReport(BUDGET_REPORT_COLUMNS)).toBe("ytd");
    expect(detectReport(INQUIRY_COLUMNS)).toBe("inquiry");
    expect(detectReport(PO_REPORT_COLUMNS)).toBe("po");
  });

  it("copes with padded headers and extra columns", () => {
    const ytd = [...BUDGET_REPORT_COLUMNS.map((name) => `${name}  `), "% USED", ""];
    expect(detectReport(ytd)).toBe("ytd");
    expect(detectReport([...INQUIRY_COLUMNS, "Link"].map((name) => ` ${name}`))).toBe("inquiry");
    expect(detectReport([...PO_REPORT_COLUMNS, "PO Fiscal Year"])).toBe("po");
  });

  it("cannot tell an unrelated header", () => {
    expect(detectReport(["A", "B"])).toBeNull();
    expect(detectReport([])).toBeNull();
  });

  it("cannot tell a report that lost a required column", () => {
    expect(detectReport(BUDGET_REPORT_COLUMNS.filter((name) => name !== "ROLLUP"))).toBeNull();
  });

  it("cannot tell a header that holds two reports' columns", () => {
    expect(detectReport([...BUDGET_REPORT_COLUMNS, ...PO_REPORT_COLUMNS])).toBeNull();
  });
});
