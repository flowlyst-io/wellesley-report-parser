import { describe, expect, it } from "vitest";
import { toCsv } from "./csv.ts";

describe("toCsv", () => {
  it("quotes only fields with a comma, quote or line break, and doubles inner quotes", () => {
    expect(toCsv(["A", "B"], [["x,y", 'he said "hi"'], ["a\nb", "plain"]], true)).toBe(
      'A,B\r\n"x,y","he said ""hi"""\r\n"a\nb",plain\r\n',
    );
  });

  it("drops the header line when asked", () => {
    expect(toCsv(["A", "B"], [["1", "2"]], false)).toBe("1,2\r\n");
  });

  it("ends every row with CRLF, the last included, and starts with no byte-order mark", () => {
    const text = toCsv(["A"], [["1"], ["2"]], true);
    expect(text.endsWith("2\r\n")).toBe(true);
    expect(text.charCodeAt(0)).toBe("A".charCodeAt(0));
  });

  it("does not quote a money value or a 55-character account code", () => {
    const code = "12345678-0001-2-210-1-1234-05-123-40-512345-00000-210_1";
    expect(code).toHaveLength(55);
    expect(toCsv(["Account Code", "Budget"], [[code, "-12.50"]], false)).toBe(`${code},-12.50\r\n`);
  });

  it("quotes a carriage return", () => {
    expect(toCsv(["A"], [["a\rb"]], false)).toBe('"a\rb"\r\n');
  });
});
