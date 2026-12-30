import test from "node:test";
import assert from "node:assert/strict";
import { SCHOOL_GAMES, groupByClass, listText } from "../school-erp-pro/src/services/games.js";

test("all Maharashtra school games present", () => {
  for (const g of ["कबड्डी","खो-खो","व्हॉलीबॉल","क्रिकेट","फुटबॉल","बॅडमिंटन","टेबल टेनिस","बुद्धिबळ","कॅरम","कुस्ती","ॲथलेटिक्स"])
    assert.ok(SCHOOL_GAMES.some(x => x.includes(g)), g);
  assert.ok(SCHOOL_GAMES.length >= 40);
});
test("class-wise grouping and auto list", () => {
  const rows = [
    { name: "B", className: "9", division: "A", rollNo: 2, grNo: "2" },
    { name: "A", className: "9", division: "A", rollNo: 1, grNo: "1" },
    { name: "C", className: "8", division: "A", rollNo: 1, grNo: "3" }];
  assert.deepEqual(groupByClass(rows).map(([k]) => k), ["8/A", "9/A"]);
  const text = listText("यादी", rows);
  assert.match(text, /इयत्ता 9\/A \(2\)/); assert.match(text, /एकूण: 3/);
});
