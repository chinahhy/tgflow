import { test, expect } from "./auth.fixture";
import { installDevApi, devFiles } from "./dev-api.fixture";
import type { WebSocketRoute } from "@playwright/test";

const headers = {
  "access-control-allow-origin": "http://localhost:3000",
  "access-control-allow-credentials": "true",
};

test("large queue keeps selection, details, filter and scroll anchor through burst updates", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  await installDevApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const base = devFiles()[0]!;
  const files = Array.from({ length: 2000 }, (_, id) => ({
    ...base,
    id: id + 1,
    messageId: id + 1,
    uniqueId: "u" + id,
    fileName:
      "第" + id + "集" + "很长的中文旅行摄影频道影片名称".repeat(8) + ".mp4",
    thumbnailFile: undefined,
  }));
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket("ws://localhost:18028/**", (s) => {
    socket = s;
  });
  let reads = 0;
  await page.route("http://localhost:18028/files?**", async (route) => {
    reads++;
    await route.fulfill({
      headers,
      json: {
        files,
        count: files.length,
        hasMore: false,
        nextFromMessageId: 0,
      },
    });
  });
  await page.goto("/?search=旅行");
  await expect(page.locator(".task-row").first()).toBeVisible();
  const target = page.locator(".task-row").filter({ hasText: "第500集" });
  await page.evaluate(() => window.scrollTo(0, 40000));
  await expect(target).toBeInViewport();
  await target.locator("input").check();
  await target.locator(".task-expand").click();
  await expect(target.locator(".task-details")).toBeVisible();
  const before = (await target.boundingBox())!.y;
  const now = Date.now();
  for (let i = 0; i < 100; i++) {
    const id = 500 + (i % 5);
    socket!.send(
      JSON.stringify({
        type: 5,
        data: {
          fileId: id + 1,
          uniqueId: "u" + id,
          downloadStatus: "downloading",
          downloadedSize: 600000000 + 100000 * i,
        },
        timestamp: now + i * 25,
      }),
    );
  }
  socket!.send(
    JSON.stringify({
      type: 5,
      data: { fileId: 1, uniqueId: "u0", downloadStatus: "completed" },
      timestamp: now + 3000,
    }),
  );
  await expect(target).toContainText("MB/s");
  await expect(target.locator("input")).toBeChecked();
  await expect(target.locator(".task-details")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("旅行");
  await expect
    .poll(async () => Math.abs((await target.boundingBox())!.y - before))
    .toBeLessThan(2);
  const rows = await page.locator(".task-row").count();
  console.log(
    "2000 tasks, rendered rows",
    rows,
    "list requests",
    reads,
    "scroll delta",
    Math.round((await target.boundingBox())!.y - before),
  );
  expect(rows).toBeLessThan(40);
  expect(reads).toBe(1);
  expect(errors).toEqual([]);
});

test("batch actions target only eligible files and cancellation requires confirmation", async ({
  page,
  csrfToken,
}) => {
  const api = await installDevApi(page);
  await page.goto("/");
  await page.getByLabel("选择已加载的任务").check();
  const actions = page.locator(".batch-toolbar");
  await actions.locator('[data-action="cancel"]').click();
  await page.getByRole("button", { name: "保留任务" }).click();
  expect(api.writes).toEqual([]);
  await actions.locator('[data-action="pause"]').click();
  await expect
    .poll(() => api.writes.at(-1))
    .toMatchObject({
      csrf: csrfToken,
      path: "/files/toggle-pause-download-multiple",
      body: {
        isPaused: true,
        files: [{ fileId: 1, uniqueId: "file-1", telegramId: 1 }],
      },
    });
  // The request is recorded before the response clears the previous selection.
  await expect(actions).toHaveCount(0);
  await page.getByLabel("选择已加载的任务").check();
  await actions.locator('[data-action="cancel"]').click();
  await page.getByRole("button", { name: "确认取消" }).click();
  await expect
    .poll(() => api.writes.at(-1))
    .toMatchObject({
      csrf: csrfToken,
      path: "/files/cancel-download-multiple",
      body: { files: [{ fileId: 1 }, { fileId: 2 }] },
    });
});

test("mobile recovery, search, storage failure, theme and disconnected Telegram", async ({
  page,
  csrfToken,
}) => {
  const api = await installDevApi(page);
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket("ws://localhost:18028/**", (s) => {
    socket = s;
  });
  await page.route("http://localhost:18028/storage", (route) =>
    route.fulfill({
      headers,
      json: {
        filesRoot: "/downloads",
        chatFolders: { "-100": "摄影 (2)" },
        usableBytes: 0,
      },
    }),
  );
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByText("请检查磁盘空间和权限")).toBeVisible();
  await page.getByRole("searchbox").fill("雨夜");
  await expect
    .poll(() =>
      api.requests.some(
        (url) =>
          url.pathname === "/files" &&
          decodeURIComponent(url.searchParams.get("search") ?? "") === "雨夜",
      ),
    )
    .toBe(true);
  await page.getByRole("tab", { name: "下载失败" }).click();
  await page.getByLabel("查看详情 雨夜街景.mp4").click();
  await expect(page.locator(".task-details")).toContainText(
    "/downloads/摄影 (2)",
  );
  await expect(page.locator(".task-details")).toContainText("写入权限");
  socket!.send(
    JSON.stringify({
      type: 6,
      data: { state: "waitingForNetwork" },
      timestamp: Date.now(),
    }),
  );
  await expect(page.getByText("Telegram 正在重连")).toBeVisible();
  socket!.send(
    JSON.stringify({
      type: 6,
      data: { state: "ready" },
      timestamp: Date.now(),
    }),
  );
  await expect(page.getByText("Telegram 已连接")).toBeVisible();
  await page.locator(".task-controls [data-action=retry]").click();
  await expect
    .poll(() => api.writes.at(-1))
    .toMatchObject({
      csrf: csrfToken,
      path: "/1/file/start-download",
      body: { fileId: 3, chatId: -100, messageId: 300 },
    });
  await expect(page.getByText("暂无符合条件的下载")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("雨夜");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBe(0);
});

test("live stream reconnects and activity can retry a recorded failure", async ({
  page,
}) => {
  const api = await installDevApi(page);
  let connections = 0;
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket("ws://localhost:18028/**", (s) => {
    socket = s;
    connections++;
  });
  await page.goto("/");
  await expect(page.locator(".task-row").first()).toBeVisible();
  await socket!.close({ code: 1011, reason: "fixture" });
  await expect.poll(() => connections).toBeGreaterThan(1);
  await page.getByRole("navigation").getByText("活动记录").click();
  await page.locator("[data-action=retry]").click();
  await expect(page.getByText("目前没有失败任务")).toBeVisible();
  expect(api.writes.at(-1)?.body.fileId).toBe(3);
  await page.getByRole("navigation").getByText("已下载").click();
  await expect(page.locator(".file-path").first()).toContainText(
    "/downloads/旅行摄影/",
  );
});

test("a subscription with empty limits can be edited, searched and disabled on a phone", async ({
  page,
}) => {
  const api = await installDevApi(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/automations?new=1&id=1&chatId=-100");
  const toggle = page.getByRole("switch", {
    name: "启用自动下载",
    exact: true,
  });
  await expect(toggle).toBeChecked();
  await expect(page.getByText("配置指南")).toHaveCount(0);
  await page.getByRole("button", { name: "视频", exact: true }).click();
  await page.getByRole("switch", { name: "下载历史文件" }).click();
  await page.getByText("更多筛选", { exact: true }).click();
  const save = page.getByRole("button", { name: "保存订阅" });
  await page.locator("#auto-extensions").fill("*.mp4");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "32" })).toBeVisible();
  expect(
    api.writes.filter((w) => w.path.endsWith("update-auto-settings")),
  ).toHaveLength(0);
  await page.locator("#auto-extensions").fill("MP4，.mkv");
  await save.click();
  await expect(page.getByText("订阅已保存")).toBeVisible();
  await page.getByRole("link", { name: "返回订阅列表" }).click();
  const row = page.locator(".subscription:not(.sub-header)");
  await expect(row).toContainText("mp4, mkv");
  await page.getByRole("searchbox").fill("不存在");
  await expect(row).toHaveCount(0);
  await page.getByRole("searchbox").fill("测试");
  await row.locator("summary").click();
  await row.getByRole("link", { name: "编辑" }).click();
  await expect(toggle).toBeChecked();
  await expect(page.locator("#auto-min-size")).toHaveValue("");
  await expect(
    page.getByRole("switch", { name: "下载历史文件" }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: "视频", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  const stop = page.getByRole("button", { name: "停止订阅" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await stop.click();
  expect(
    api.writes.filter((w) => w.path.endsWith("update-auto-settings")),
  ).toHaveLength(1);
  page.once("dialog", (dialog) => dialog.accept());
  await stop.click();
  await expect(page.getByRole("heading", { name: "添加订阅" })).toBeVisible();
  await expect(row).toHaveCount(0);
  expect(
    api.writes.filter((w) => w.path.endsWith("update-auto-settings")).at(-1)
      ?.body,
  ).toMatchObject({ download: { enabled: false } });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBe(0);
});

test("settings draft can be discarded without writing and save sends only the modified key", async ({
  page,
}) => {
  const api = await installDevApi(page);
  await page.goto("/settings");
  const toggle = page.locator("#thumbnail-auto-load");
  await expect(toggle).toBeVisible();
  const initial = await toggle.isChecked();
  await toggle.click();
  await page.getByRole("tab", { name: "存储" }).click();
  await page.getByRole("tab", { name: "常规" }).click();
  expect(await toggle.isChecked()).toBe(!initial);
  await page.getByRole("button", { name: "放弃修改" }).click();
  expect(await toggle.isChecked()).toBe(initial);
  expect(api.writes).toEqual([]);
  await toggle.click();
  await page.locator("form button[type=submit]").click();
  await expect
    .poll(() => api.writes.at(-1)?.body)
    .toEqual({ thumbnailAutoLoad: String(!initial) });
});

test("caption naming is opt-in, stays in the assigned folder and never enables past transfers", async ({
  page,
}) => {
  const api = await installDevApi(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/automations?new=1&id=1&chatId=-100");
  await page.getByText("索引与自动转移", { exact: true }).click();
  await page.locator("#enable-transfer").click();
  await expect(page.locator("#destination")).toHaveValue("/downloads");
  await expect(page.locator("#caption-name")).not.toBeChecked();
  await page.locator("#caption-name").click();
  await page.getByRole("button", { name: "保存订阅" }).click();
  await expect(page.getByText("订阅已保存")).toBeVisible();
  expect(
    api.writes.find((w) => w.path.endsWith("update-auto-settings"))?.body
      .transfer,
  ).toMatchObject({
    enabled: true,
    rule: {
      useCaptionName: true,
      transferHistory: false,
      transferPolicy: "GROUP_BY_CHAT",
      duplicationPolicy: "SKIP",
      destination: "/downloads",
    },
  });
  await page.reload();
  await expect(page.locator("#caption-name")).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBe(0);
  await page.getByRole("button", { name: "保存订阅" }).scrollIntoViewIfNeeded();
  if (process.env.TGFLOW_SCREENSHOT_DIR)
    await page.screenshot({
      path: process.env.TGFLOW_SCREENSHOT_DIR + "/caption-mobile-dark.png",
    });
});

test("mixed queue selects only actionable rows and shows unknown totals on mobile", async ({
  page,
}) => {
  await installDevApi(page);
  await page.setViewportSize({ width: 375, height: 812 });
  const [active, paused, failed] = devFiles();
  const files = [
    { ...active!, size: 0 },
    { ...paused!, uniqueId: "" },
    failed!,
  ];
  await page.route("http://localhost:18028/files?**", (route) =>
    route.fulfill({
      headers,
      json: { files, count: files.length, hasMore: false, nextFromMessageId: 0 },
    }),
  );
  await page.goto("/");
  const all = page.getByLabel("选择已加载的任务");
  await all.check();
  await expect(all).toBeChecked();
  await expect(page.locator(".task-row input:checked")).toHaveCount(2);
  await all.uncheck();
  await expect(page.locator(".task-row input:checked")).toHaveCount(0);
  const row = page.locator(".task-row").first();
  await expect(row.locator(".task-meter")).toContainText("552 MB");
  await expect(row.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow", /.+/);
  await row.locator(".task-expand").click();
  await expect(row.locator(".task-details")).toContainText("总大小未知");
  const failure = page.locator(".task-failure");
  await failure.click();
  await expect(failure).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".task-details").last()).toContainText("写入权限");
  await failure.click();
  await expect(failure).toHaveAttribute("aria-expanded", "false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
