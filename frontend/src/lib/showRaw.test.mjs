// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const { readShowRaw, writeShowRaw, SHOW_RAW_KEY } =
  await import("./showRaw.ts");

// A stand-in for localStorage.
const memory = (items = {}) => ({
  items,
  getItem: (k) => (k in items ? items[k] : null),
  setItem: (k, v) => {
    items[k] = String(v);
  },
});
const broken = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

test("raw readings are off until turned on", () => {
  assert.equal(readShowRaw(memory()), false);
  assert.equal(readShowRaw(memory({ [SHOW_RAW_KEY]: "false" })), false);
  assert.equal(readShowRaw(memory({ [SHOW_RAW_KEY]: "yes" })), false);
  assert.equal(readShowRaw(memory({ [SHOW_RAW_KEY]: "true" })), true);
});

test("the choice is remembered on this device", () => {
  const storage = memory();
  writeShowRaw(storage, true);
  assert.equal(readShowRaw(storage), true);
  writeShowRaw(storage, false);
  assert.equal(readShowRaw(storage), false);
  assert.equal(SHOW_RAW_KEY, "madam.showRaw");
});

test("storage that can't be used is off, and never an error", () => {
  assert.equal(readShowRaw(broken), false);
  assert.equal(readShowRaw(null), false);
  assert.doesNotThrow(() => writeShowRaw(broken, true));
  assert.doesNotThrow(() => writeShowRaw(null, true));
});
