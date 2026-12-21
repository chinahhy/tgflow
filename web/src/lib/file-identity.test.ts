import { expect, test } from "vitest";
import { displayFileName } from "./file-identity";

test("use the stored basename after publication, never a temporary path", () => {
  const record = { fileName: "4.mp4", localPath: "/downloads/频道/春游.mp4" };
  expect(displayFileName({ ...record, downloadStatus: "completed" })).toBe(
    "春游.mp4",
  );
  expect(displayFileName({ ...record, downloadStatus: "downloading" })).toBe(
    "4.mp4",
  );
  expect(
    displayFileName({ ...record, downloadStatus: "completed", localPath: "" }),
  ).toBe("4.mp4");
});
