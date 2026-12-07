import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { appDb } from '../../data/database';

const memoModules = import.meta.glob<{ MemoList: ComponentType }>('./MemoList.tsx');

async function renderMemoList() {
  const loadModule = memoModules['./MemoList.tsx'];
  expect(loadModule, 'MemoList has not been implemented yet').toBeDefined();
  if (!loadModule) return null;
  const { MemoList } = await loadModule();
  return render(<MemoList />);
}

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('Quick Memos', () => {
  it('adds a manually entered memo with an optional display time', async () => {
    const user = userEvent.setup();
    await renderMemoList();

    await user.type(screen.getByLabelText('备忘内容'), '给导师发送实验进展');
    await user.type(screen.getByLabelText('备忘时间'), '16:00');
    await user.click(screen.getByRole('button', { name: '添加备忘' }));

    expect(await screen.findByText('给导师发送实验进展')).toBeVisible();
    expect(screen.getByText('16:00')).toBeVisible();
    expect(await appDb.memos.count()).toBe(1);
  });

  it('rejects blank content and stores long Chinese memos without truncation', async () => {
    const user = userEvent.setup();
    await renderMemoList();
    const content = screen.getByLabelText('备忘内容');

    await user.click(screen.getByRole('button', { name: '添加备忘' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请填写备忘内容');
    await user.type(content, '   ');
    await user.click(screen.getByRole('button', { name: '添加备忘' }));
    expect(await appDb.memos.count()).toBe(0);

    const longMemo = '记得整理科研观察和补充实验记录'.repeat(12);
    await user.clear(content);
    await user.type(content, longMemo);
    await user.click(screen.getByRole('button', { name: '添加备忘' }));
    expect(await screen.findByText(longMemo)).toBeVisible();
    await waitFor(async () => expect((await appDb.memos.toArray())[0]?.content).toBe(longMemo));
  });

  it('edits and deletes a memo', async () => {
    const user = userEvent.setup();
    await appDb.memos.put({
      id: 'memo-1', content: '原始备忘', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderMemoList();
    await screen.findByText('原始备忘');

    await user.click(screen.getByRole('button', { name: '编辑备忘：原始备忘' }));
    await user.clear(screen.getByLabelText('备忘内容'));
    await user.type(screen.getByLabelText('备忘内容'), '更新后的备忘');
    await user.click(screen.getByRole('button', { name: '保存修改' }));
    expect(await screen.findByText('更新后的备忘')).toBeVisible();

    await user.click(screen.getByRole('button', { name: '删除备忘：更新后的备忘' }));
    await waitFor(async () => expect(await appDb.memos.count()).toBe(0));
  });
});
