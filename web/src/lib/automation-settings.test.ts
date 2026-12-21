import { expect, test } from "vitest";
import {
  readAutomation,
  subscriptionDraft,
  parseExtensions,
  allTypes,
  isSubscribed,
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

test("new subscriptions never scan or move history by default", () => {
  const draft = subscriptionDraft();
  expect(draft.download.enabled).toBe(true);
  expect(draft.download.rule.downloadHistory).toBe(false);
  expect(draft.transfer.enabled).toBe(false);
  expect(allTypes(draft.download.rule.fileTypes)).toBe(true);
  expect(allTypes(["audio", "photo", "video", "file"])).toBe(true);
  expect(allTypes(["video"])).toBe(false);
});

test("existing rules, including index-only subscriptions, survive editing", () => {
  const draft = subscriptionDraft();
  draft.download.enabled = false;
  draft.preload.enabled = true;
  draft.download.rule.downloadHistory = true;
  draft.download.rule.fileTypes = ["video"];
  expect(isSubscribed(draft)).toBe(true);
  expect(subscriptionDraft(draft)).toEqual(draft);
});

test("extension and path validation follows download and transfer switches", () => {
  const draft = subscriptionDraft();
  expect(parseExtensions(".MP4，mkv mp4、.ZIP")).toEqual(["mp4", "mkv", "zip"]);
  draft.download.rule.extensions = parseExtensions("*.mp4");
  expect(automationValidationError(draft)).toBeTruthy();
  draft.download.enabled = false;
  expect(automationValidationError(draft)).toBeUndefined();
  draft.transfer.enabled = true;
  for (const destination of [" ", "/a/../b", "/a*"]) {
    draft.transfer.rule.destination = destination;
    expect(automationValidationError(draft)).toBeTruthy();
  }
  draft.transfer.rule.destination = "/downloads";
  expect(automationValidationError(draft)).toBeUndefined();
});
