import { expect, it } from "vitest";
import { sample } from "./use-transfer-meter";
it("estimates only from monotonic fresh byte samples, and resets after gaps and restarts", () => {
  const a = sample(undefined, 10, 1000, 1);
  const b = sample(a, 2010, 2000, 2);
  expect(a.speed).toBe(0);
  expect(b.speed).toBe(2000);
  expect(sample(b, 10, 1400, 3)).toBe(b);
  expect(sample(b, 2015, 2100, 3)).toBe(b);
  expect(sample(b, 5010, 9000, 10).speed).toBe(0);
  expect(sample(b, 0, 3000, 4).speed).toBe(0);
});
