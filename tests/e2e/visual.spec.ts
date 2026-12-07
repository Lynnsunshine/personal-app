import { expect, test } from '@playwright/test';

test('uses the workspace theme and keeps all desktop routes within the canvas', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  await expect(page.locator('.sidebar')).toHaveCSS('background-color', 'rgb(31, 55, 51)');
  await expect(page.locator('.app-main')).toHaveCSS('background-color', 'rgb(246, 245, 240)');
  await expect(page.locator('h1')).toHaveCSS('font-size', '32px');
  const homeLink = page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '首页总览' });
  await expect(homeLink).toHaveClass(/active/);
  await page.keyboard.press('Tab');
  await expect(homeLink).toBeFocused();
  await expect(homeLink).toHaveCSS('outline-style', 'solid');
  await expect(homeLink).toHaveCSS('outline-width', '3px');

  const pages = [
    { label: '今日计划', heading: '今日计划' },
    { label: 'AI 学习', heading: 'AI 学习' },
    { label: '科研工作', heading: '科研工作' },
    { label: '健身计划', heading: '健身计划' },
    { label: '首页总览', heading: '首页总览' },
  ];
  for (const item of pages) {
    await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: item.label }).click();
    await expect(page.getByRole('heading', { name: item.heading, level: 1 })).toBeVisible();
    const width = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
    expect(width.document).toBeLessThanOrEqual(width.viewport);
  }
});
