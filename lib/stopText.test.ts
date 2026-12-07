// Every value here is invented.
import { describe, expect, it } from "vitest";
import { describeStop, stopAsTsv } from "./stopText.ts";

describe("describeStop", () => {
  it("says 'twice' for duplicates and names the file as board D does", () => {
    const text = describeStop({
      kind: "duplicate-codes",
      detail: [
        { code: "A-1", file: "budget-data.csv", times: 2 },
        { code: "B-2", file: "budget-tracker.csv", times: 2 },
      ],
    });
    expect(text.title).toBe("2 account codes appear twice");
    expect(text.rows).toEqual([
      ["A-1", "Budget data", "2"],
      ["B-2", "Budget tracker", "2"],
    ]);
    expect(text.subtitle).toBe("Budget Tracker would reject the files, so none were made.");
  });

  it("says 'more than once' when any code repeats three times", () => {
    const text = describeStop({ kind: "duplicate-codes", detail: [{ code: "A-1", file: "budget-data.csv", times: 3 }] });
    expect(text.title).toBe("1 account code appears more than once");
  });

  it("lists every report that is missing columns", () => {
    const text = describeStop({
      kind: "missing-columns",
      detail: [
        { report: "ytd", fileName: "a.xlsx", missing: ["ROLLUP"], present: ["ORG", "OBJECT"] },
        { report: "po", fileName: "b.xlsx", missing: ["PO #", "Vendor Name"], present: ["Org Code"] },
      ],
    });
    expect(text.title).toBe("2 reports are missing columns");
    expect(text.rows).toEqual([
      ["YTD Budget Report", "ROLLUP", "ORG, OBJECT"],
      ["Open Purchase Orders by Account", "PO #, Vendor Name", "Org Code"],
    ]);
    expect(text.sentence).toContain("YTD Budget Report (a.xlsx) doesn't have: ROLLUP.");
  });

  it("describes the other stops, each ending with the ask to send the list", () => {
    const stops = [
      { kind: "org-conflict" as const, detail: { orgs: [{ org: "12345678", combinations: [["0001", "2"], ["0009", "2"]] }] } },
      { kind: "inquiry-duplicate-key" as const, detail: { keys: [{ org: "12345678", object: "512345", project: "00000" }] } },
      { kind: "school-po-unknown-org" as const, detail: [{ org: "19999999", po: "32000099" }] },
      { kind: "bad-po-date" as const, detail: { po: "32000001", value: "" } },
      { kind: "bad-number" as const, detail: { report: "ytd", column: "YTD ACTUAL", value: "abc" } },
    ];
    for (const stop of stops) {
      const text = describeStop(stop);
      expect(text.sentence.endsWith("Send this list to flowlyst.")).toBe(true);
      expect(text.subtitle).toBe("No files were made.");
      expect(text.rows.every((row) => row.length === text.columns.length)).toBe(true);
    }
    expect(describeStop(stops[0]).rows[0][1]).toBe("0001-2\n0009-2");
    expect(describeStop(stops[3]).rows[0][1]).toBe("(blank)");
  });
});

describe("stopAsTsv", () => {
  it("writes the header and rows tab-separated and puts a multi-line cell on one line", () => {
    const text = describeStop({
      kind: "org-conflict",
      detail: { orgs: [{ org: "12345678", combinations: [["0001"], ["0009"]] }] },
    });
    expect(stopAsTsv(text)).toBe("Org\tSegment combinations\n12345678\t0001 | 0009");
  });
});
