import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

const navigation = ['首页总览', '今日计划', 'AI 学习', '科研工作', '健身计划'];
const appModules = import.meta.glob<{ AppRoutes: ComponentType }>('./App.tsx');

async function renderAt(path: string) {
  const loadApp = appModules['./App.tsx'];
  expect(loadApp, 'AppRoutes has not been implemented yet').toBeDefined();
  if (!loadApp) return null;
  const { AppRoutes } = await loadApp();
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('app navigation', () => {
  it('renders the five primary links in the approved order', async () => {
    await renderAt('/');

    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/', '/today', '/learning', '/research', '/fitness',
    ]);
    for (const label of navigation) expect(within(nav).getByRole('link', { name: label })).toBeVisible();
  });

  it.each([
    ['/', '首页总览'],
    ['/today', '今日计划'],
    ['/learning', 'AI 学习'],
    ['/research', '科研工作'],
    ['/fitness', '健身计划'],
  ])('opens %s and marks %s active', async (path, label) => {
    const user = userEvent.setup();
    await renderAt('/');
    const link = screen.getByRole('link', { name: label });
    expect(link).toHaveAttribute('href', path);
    await user.click(link);

    expect(screen.getByRole('heading', { name: label, level: 1 })).toBeVisible();
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
  });

  it('offers a route back home for unknown paths', async () => {
    const user = userEvent.setup();
    await renderAt('/unknown');

    expect(screen.getByRole('heading', { name: '页面不存在' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: '返回首页' }));
    expect(screen.getByRole('heading', { name: '首页总览', level: 1 })).toBeVisible();
  });
});
