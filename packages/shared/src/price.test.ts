import { test } from "node:test";
import assert from "node:assert/strict";
import { formatServicePrice as f, formatTotal as t, estimateWord } from "./price.ts";

const L = ["az", "en", "ru"] as const;

test("FIXED", () => {
  assert.deepEqual(L.map((l) => f({ price: 30, priceType: "FIXED" }, l)), ["30 ₼", "30 ₼", "30 ₼"]);
  assert.equal(f({ price: 30 }, "az"), "30 ₼"); // missing type = FIXED
  assert.equal(f({ price: 30, priceType: "weird" }, "en"), "30 ₼");
  assert.equal(f({ price: 12.5 }, "az"), "12,5 ₼");
  assert.equal(f({ price: 12.5 }, "en"), "12.5 ₼");
  assert.equal(f({ price: 30, currency: "PLN" }, "en"), "30 PLN");
  assert.equal(f({ price: null }, "az"), "");
});
test("FREE", () => {
  assert.deepEqual(L.map((l) => f({ price: 0, priceType: "FIXED" }, l)), ["Pulsuz", "Free", "Бесплатно"]);
  assert.equal(f({ price: 0 }, "az"), "Pulsuz");
});
test("FROM", () => {
  assert.deepEqual(L.map((l) => f({ price: 30, priceType: "FROM" }, l)), ["30 ₼-dan", "from 30 ₼", "от 30 ₼"]);
});
test("RANGE", () => {
  assert.deepEqual(L.map((l) => f({ price: 30, priceMax: 50, priceType: "RANGE" }, l)), ["30–50 ₼", "30–50 ₼", "30–50 ₼"]);
  // no usable top: never show the raw minimum as exact
  assert.equal(f({ price: 30, priceType: "RANGE" }, "en"), "from 30 ₼");
  assert.equal(f({ price: 30, priceMax: 30, priceType: "RANGE" }, "ru"), "от 30 ₼");
});
test("totals: all fixed", () => {
  const r = t([{ price: 30 }, { price: 20, priceType: "FIXED" }], "en");
  assert.deepEqual(r, { text: "50 ₼", estimate: false, min: 50, max: 50, kind: "FIXED" });
  assert.equal(t([{ price: 0 }], "az").text, "Pulsuz");
  assert.equal(t([], "az").estimate, false);
});
test("totals: mixed basket is an estimate", () => {
  assert.deepEqual(L.map((l) => t([{ price: 30 }, { price: 50, priceType: "FROM" }], l).text), ["80 ₼-dan", "from 80 ₼", "от 80 ₼"]);
  assert.equal(t([{ price: 30 }, { price: 50, priceType: "FROM" }], "az").estimate, true);
  // a FROM next to a RANGE stays open-ended
  assert.equal(t([{ price: 20, priceMax: 40, priceType: "RANGE" }, { price: 10, priceType: "FROM" }], "en").text, "from 30 ₼");
});
test("totals: range sums", () => {
  const r = t([{ price: 30, priceMax: 50, priceType: "RANGE" }, { price: 20, priceType: "FIXED" }, { price: 30, priceMax: 50, priceType: "RANGE" }], "en", "AZN");
  assert.deepEqual(r, { text: "80–120 ₼", estimate: true, min: 80, max: 120, kind: "RANGE" });
});
test("estimate word", () => {
  assert.deepEqual(L.map(estimateWord), ["təxmini", "approx.", "примерно"]);
});
