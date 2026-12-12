import test from "node:test";
import assert from "node:assert/strict";
import { priority } from "../shared.js";

test("priority boundary values", () => {
  // Low: below 2000
  assert.equal(priority(1), "Low");
  assert.equal(priority(1999), "Low");

  // Medium: 2000 to 4999
  assert.equal(priority(2000), "Medium");
  assert.equal(priority(4999), "Medium");

  // High: 5000 and above
  assert.equal(priority(5000), "High");
  assert.equal(priority(5001), "High");
  assert.equal(priority(100000), "High");
});