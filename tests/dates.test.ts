import { describe, expect, it } from "vitest";
import {
  formatMonthShort,
  formatMonthYear,
  formatReportDate,
} from "@/lib/dates";

describe("dates helpers", () => {
  it("formats ISO dates as '7 Oct 2026'", () => {
    expect(formatReportDate("2026-10-07")).toBe("7 Oct 2026");
    expect(formatReportDate("2026-01-12")).toBe("12 Jan 2026");
  });

  it("formats short month and month-year labels", () => {
    expect(formatMonthShort("2026-07-14")).toBe("Jul");
    expect(formatMonthYear("2026-10-07")).toBe("October 2026");
  });

  it("returns original string for invalid date formats", () => {
    expect(formatReportDate("07/10/2026")).toBe("07/10/2026");
    expect(formatMonthShort("not-a-date")).toBe("not-a-date");
    expect(formatMonthYear("2026-13-01")).toBe("2026-13-01");
  });
});
