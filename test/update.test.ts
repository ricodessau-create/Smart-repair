import assert from "node:assert/strict";
import test from "node:test";
import { newer } from "../src/update";

test("vergleicht Versionsnummern", () => {
  assert.equal(newer("0.3.0", "0.2.0"), true);
  assert.equal(newer("0.2.1", "0.2.0"), true);
  assert.equal(newer("0.2.0", "0.2.0"), false);
  assert.equal(newer("0.1.9", "0.2.0"), false);
  assert.equal(newer("1.0.0", "0.9.9"), true);
});
