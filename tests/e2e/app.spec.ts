import { chromium, expect, test, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

function readMemos(page: Page) {
  return page.evaluate(() => new Promise<{ content: string }[]>((resolve, reject) => {
    const request = indexedDB.open('personal-work-life-app');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const read = request.result.transaction('memos', 'readonly').objectStore('memos').getAll();
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    };
  }));
}
test('completes the cross-module workflow and reflects distinct summaries on Home', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('计划名称').fill('整理本周工作');
  await page.getByRole('button', { name: '添加计划' }).click();
  await page.getByLabel('备忘内容').fill('下午整理材料');
  await page.getByRole('button', { name: '添加备忘' }).click();

  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: 'AI 学习' }).click();
  await page.getByLabel('学习主题名称').fill('本地 AI');
  await page.getByRole('button', { name: '添加学习主题' }).click();
  await page.getByLabel('笔记标题').fill('向量检索笔记');
  await page.getByLabel('学习内容').fill('记录召回与排序方法');
  await page.getByRole('button', { name: '添加学习记录' }).click();

  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '科研工作' }).click();
  await page.getByLabel('科研项目名称').fill('样本分析课题');
  await page.getByRole('button', { name: '添加科研项目' }).click();
  await page.getByLabel('研究记录标题').fill('第一轮测量');
  await page.getByLabel('下一步').fill('整理实验数据');
  await page.getByRole('button', { name: '添加研究记录' }).click();
  await expect(page.getByText('第一轮测量')).toBeVisible();
  await page.getByRole('button', { name: '加入今日计划：整理实验数据' }).click();

  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '健身计划' }).click();
  await page.getByRole('button', { name: '新建训练计划' }).click();
  await page.getByLabel('训练计划名称').fill('全身训练');
  await page.getByLabel('动作名称').fill('深蹲');
  const weekdayLabels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const todayWeekday = await page.evaluate(() => new Date().getDay());
  await page.getByLabel(weekdayLabels[todayWeekday]).check();
  await page.getByRole('button', { name: '保存训练计划' }).click();
  await page.getByRole('grid', { name: '训练日历' }).getByRole('button', { name: '记录训练：全身训练' }).first().click();
  await page.getByRole('button', { name: '保存训练记录' }).click();

  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '首页总览' }).click();
  await expect(page.getByText('整理本周工作')).toBeVisible();
  await expect(page.getByText('下午整理材料')).toBeVisible();
  await expect(page.getByText('本地 AI')).toBeVisible();
  await expect(page.getByText('样本分析课题')).toBeVisible();
  await expect(page.getByText(/本周训练：1 次/)).toBeVisible();
  await expect(page.getByText('整理实验数据')).toBeVisible();
});

test('keeps IndexedDB records after a full page reload on the stable local origin', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('备忘内容').fill('刷新后仍在的备忘');
  await page.getByRole('button', { name: '添加备忘' }).click();
  await expect(page.getByText('刷新后仍在的备忘')).toBeVisible();
  expect(await readMemos(page)).toEqual(expect.arrayContaining([expect.objectContaining({ content: '刷新后仍在的备忘' })]));
  await page.reload();
  expect(await readMemos(page)).toEqual(expect.arrayContaining([expect.objectContaining({ content: '刷新后仍在的备忘' })]));
  await expect(page.getByText('刷新后仍在的备忘')).toBeVisible();
});

test('keeps data after closing and reopening Chromium with the same browser profile', async ({ baseURL }, testInfo) => {
  const profile = testInfo.outputPath('persistent-browser-profile');
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const launchOptions = { headless: true, ...(executablePath ? { executablePath } : {}) };
  let context = await chromium.launchPersistentContext(profile, launchOptions);
  let page = context.pages()[0] ?? await context.newPage();
  await page.goto(baseURL!);
  await page.getByLabel('备忘内容').fill('重新打开浏览器后仍在');
  await page.getByRole('button', { name: '添加备忘' }).click();
  await expect(page.getByText('重新打开浏览器后仍在')).toBeVisible();
  expect(await readMemos(page)).toEqual(expect.arrayContaining([expect.objectContaining({ content: '重新打开浏览器后仍在' })]));
  await context.close();

  context = await chromium.launchPersistentContext(profile, launchOptions);
  page = context.pages()[0] ?? await context.newPage();
  await page.goto(baseURL!);
  expect(await readMemos(page)).toEqual(expect.arrayContaining([expect.objectContaining({ content: '重新打开浏览器后仍在' })]));
  await expect(page.getByText('重新打开浏览器后仍在')).toBeVisible({ timeout: 15_000 });
  await context.close();
});

test('exports and restores a valid JSON file after explicit confirmation', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByLabel('备忘内容').fill('恢复前的数据');
  await page.getByRole('button', { name: '添加备忘' }).click();
  await page.getByRole('button', { name: '数据管理' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出备份' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.json$/);

  const restoreFile = testInfo.outputPath('restore.json');
  const now = new Date().toISOString();
  await writeFile(restoreFile, JSON.stringify({
    format: 'work-life-app-backup', schemaVersion: 1, exportedAt: now,
    data: {
      plans: [], memos: [{ id: 'restored-memo', content: '从备份恢复的数据', createdAt: now, updatedAt: now }],
      learningTopics: [], learningNotes: [], researchProjects: [], researchEntries: [], workoutPlans: [], workoutSessions: [],
    },
  }), 'utf8');
  await page.getByLabel('选择备份文件').setInputFiles(restoreFile);
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByText('恢复前的数据')).toBeVisible();
  await page.getByRole('button', { name: '确认恢复备份' }).click();
  await expect(page.getByText('恢复前的数据')).toHaveCount(0);
  await expect(page.getByText('从备份恢复的数据')).toBeVisible();

  const invalidFile = testInfo.outputPath('invalid-backup.json');
  await writeFile(invalidFile, '{broken JSON', 'utf8');
  await page.getByLabel('选择备份文件').setInputFiles(invalidFile);
  await expect(page.getByRole('alert')).toContainText('无法读取备份文件');
  await expect(page.getByText('从备份恢复的数据')).toBeVisible();
});

test('works with external requests blocked and only requests the local loopback origin', async ({ page, baseURL }) => {
  const observed: string[] = [];
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    observed.push(url);
    if (new URL(url).origin !== origin) await route.abort();
    else await route.continue();
  });
  await page.goto('/');
  await page.getByLabel('计划名称').fill('离线新增计划');
  await page.getByRole('button', { name: '添加计划' }).click();
  await expect(page.getByText('离线新增计划')).toBeVisible();
  expect(observed.length).toBeGreaterThan(0);
  expect(observed.every((url) => new URL(url).origin === origin)).toBe(true);
});
