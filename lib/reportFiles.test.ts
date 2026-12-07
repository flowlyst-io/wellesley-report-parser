import { describe, expect, it } from "vitest";
import { filesFor, isXlsxName, needsAnswer, readyToConvert, toConvertInput } from "./reportFiles.ts";
import type { PickedFile, ReadyFile } from "./reportFiles.ts";
import type { ReportKind } from "./conversion/detect.ts";

let counter = 0;
const ready = (detected: ReportKind | null, chosen: ReportKind | null = null): ReadyFile => ({
  id: ++counter,
  name: `file-${counter}.xlsx`,
  status: "ready",
  rows: [],
  rowCount: 0,
  detected,
  chosen,
});

describe("which report a file is", () => {
  it("takes the user's pick over what the columns say", () => {
    const file = ready(null, "ytd");
    expect(filesFor([file], "ytd")).toHaveLength(1);
    expect(needsAnswer(file)).toBe(false);
  });

  it("asks about a file the columns could not place", () => {
    expect(needsAnswer(ready(null))).toBe(true);
  });

  it("accepts .xlsx in any letter case and nothing else", () => {
    expect(isXlsxName("A.XLSX")).toBe(true);
    expect(isXlsxName("a.xls")).toBe(false);
    expect(isXlsxName("a.txt")).toBe(false);
  });
});

describe("readyToConvert", () => {
  const three = (): PickedFile[] => [ready("ytd"), ready("inquiry"), ready("po")];

  it("is true with exactly one file per report", () => {
    expect(readyToConvert(three())).toBe(true);
  });

  it("is false with a report missing", () => {
    expect(readyToConvert(three().slice(0, 2))).toBe(false);
  });

  it("is false with two files for one report", () => {
    expect(readyToConvert([...three(), ready("ytd")])).toBe(false);
  });

  it("is false while a file waits for an answer or is being read", () => {
    expect(readyToConvert([...three(), ready(null)])).toBe(false);
    expect(readyToConvert([...three(), { id: 99, name: "x.xlsx", status: "reading" }])).toBe(false);
  });

  it("ignores a file that could not be read", () => {
    expect(readyToConvert([...three(), { id: 98, name: "x.txt", status: "failed", message: "no" }])).toBe(true);
  });

  it("is true once an unplaced file is assigned to the missing report", () => {
    expect(readyToConvert([ready("ytd"), ready("inquiry"), ready(null, "po")])).toBe(true);
  });
});

describe("toConvertInput", () => {
  it("hands each report its own file", () => {
    const [ytd, inquiry, po] = [ready("ytd"), ready("inquiry"), ready(null, "po")];
    const input = toConvertInput([po, ytd, inquiry]);
    expect(input.ytd.fileName).toBe(ytd.name);
    expect(input.inquiry.fileName).toBe(inquiry.name);
    expect(input.po.fileName).toBe(po.name);
  });
});
