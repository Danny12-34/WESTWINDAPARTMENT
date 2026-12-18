import test from "node:test";
import assert from "node:assert/strict";
import { findOccupiedRangeConflict } from "./tenantUtils.js";

test("findOccupiedRangeConflict rejects overlapping date ranges", () => {
  const ranges = [
    { arrival_date: "2026-12-20", departure_date: "2026-12-25" },
  ];

  assert.equal(
    findOccupiedRangeConflict("2026-12-24", "2026-12-30", ranges)?.arrival_date,
    "2026-12-20",
  );
});

test("findOccupiedRangeConflict allows adjacent date ranges", () => {
  const ranges = [
    { arrival_date: "2026-12-20", departure_date: "2026-12-25" },
  ];

  assert.equal(
    findOccupiedRangeConflict("2026-12-26", "2026-12-30", ranges),
    null,
  );
});
