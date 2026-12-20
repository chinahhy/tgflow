import { expect, test } from "vitest";
import {
  readAutomation,
  automationValidationError,
} from "./automation-settings";
import type { Auto } from "./types";

test("null limits from persisted records remain unrestricted", () => {
  const auto = readAutomation(
    JSON.parse(
      '{"download":{"enabled":true,"rule":{"minSize":null,"maxSize":null,"fileTypes":null,"query":null}}}',
    ) as Auto,
  );
  expect(auto.download.rule.fileTypes).toEqual([]);
  expect(auto.download.rule.query).toBe("");
  expect(auto.transfer.enabled).toBe(false);
  expect(automationValidationError(auto)).toBeUndefined();
  auto.download.rule.minSize = 400;
  auto.download.rule.maxSize = 200;
  expect(automationValidationError(auto)).toBeTruthy();
});
