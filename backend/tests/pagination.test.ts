import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePage, PaginationError } from "../src/utils/pagination.js";

test("Returns undefined when no parameters are provided", () => {
  assert.equal(parsePage({}), undefined);
});

test("Accepts valid limit and offset", () => {
  const result = parsePage({ limit: "10", offset: "20" });

  assert.deepEqual(result, { limit: 10, offset: 20 });
});

test("Defaults offset to zero when only limit is provided", () => {
  const result = parsePage({ limit: "10" });

  assert.deepEqual(result, { limit: 10, offset: 0 });
});

test("Defaults limit to 100 when only offset is provided", () => {
  const result = parsePage({ offset: "20" });

  assert.deepEqual(result, { limit: 100, offset: 20 });
});

test("Accepts minimum valid values", () => {
  const result = parsePage({ limit: "1", offset: "0" });

  assert.deepEqual(result, { limit: 1, offset: 0 });
});

test("Accepts maximum valid values", () => {
  const result = parsePage({ limit: "100", offset: "100000" });

  assert.deepEqual(result, { limit: 100, offset: 100000 });
});

test("Rejects invalid limit values", () => {
  const invalidLimits = ["0", "-1", "101", "abc", "2.5", ""];

  for (const limit of invalidLimits) {
    assert.throws(() => parsePage({ limit }), PaginationError);
  }
});

test("Rejects invalid offset values", () => {
  const invalidOffsets = ["-1", "100001", "abc", "2.5", ""];

  for (const offset of invalidOffsets) {
    assert.throws(() => parsePage({ offset }), PaginationError);
  }
});

test("Rejects duplicate parameters", () => {
  assert.throws(
    () => parsePage({ limit: ["1", "2"] }),
    PaginationError
  );

  assert.throws(
    () => parsePage({ offset: ["1", "2"] }),
    PaginationError
  );
});

test("Rejects unknown query parameters", () => {
  assert.throws(
    () => parsePage({ limit: "10", page: "2" }),
    PaginationError
  );
});