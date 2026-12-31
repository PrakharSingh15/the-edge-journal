import test from "node:test";
import assert from "node:assert/strict";
import { shouldWelcome, salutation } from "./src/arrival.mjs";
test("Local greeting switches at 5, noon and 17, including midnight", () => {
  for (const [hour, period] of [
    [0, "Evening"],
    [4, "Evening"],
    [5, "Morning"],
    [11, "Morning"],
    [12, "Afternoon"],
    [16, "Afternoon"],
    [17, "Evening"],
    [19, "Evening"],
    [20, "Evening"],
    [23, "Evening"],
  ]) {
    assert.deepEqual(
      salutation({ display: " Prakhar Singh ", username: "p.singh" }, hour),
      { name: "Prakhar", period },
    );
  }
  assert.equal(salutation({ username: "alex_42" }, 10).name, "Alex_42");
  assert.equal(
    salutation({ username: "someone", display: "李 明" }, 10).name,
    "李",
  );
});
test("Only authentication or a fresh return after 30s triggers arrival", () => {
  for (const reason of ["register", "login", "recover"])
    assert(shouldWelcome(reason, "reload", 8, 9));
  for (const reason of ["save", "switch", "sync", undefined])
    assert(!shouldWelcome(reason, "navigate", 1, 100000));
  assert(!shouldWelcome("startup", "reload", 1, 100000));
  assert(!shouldWelcome("startup", "navigate", 5, 30004));
  assert(shouldWelcome("startup", "navigate", 5, 30005));
  assert(shouldWelcome("startup", "back_forward", 5, 31005));
  assert(shouldWelcome("startup", "navigate", 0, 100));
});
