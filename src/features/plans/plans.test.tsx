import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { appDb } from '../../data/database';

const pageModules = import.meta.glob<{ TodayPage: ComponentType }>('./TodayPage.tsx');

async function renderTodayPage() {
  const loadPage = pageModules['./TodayPage.tsx'];
  expect(loadPage, 'TodayPage has not been implemented yet').toBeDefined();
  if (!loadPage) return null;
  const { TodayPage } = await loadPage();
  return render(<MemoryRouter><TodayPage /></MemoryRouter>);
}

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe("Today's Plan", () => {
  it('shows a long-term plan on every day in its date range and preserves the range while editing', async () => {
    const user = userEvent.setup();
    await renderTodayPage();
    fireEvent.change(screen.getByLabelText('计划日期'), { target: { value: '2026-12-15' } });
    await user.type(screen.getByLabelText('计划名称'), '完成季度报告');
    fireEvent.change(screen.getByLabelText('计划开始日期'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('计划结束日期'), { target: { value: '2027-01-15' } });
    await user.click(screen.getByRole('button', { name: '添加计划' }));

    expect(await screen.findByText('完成季度报告')).toBeVisible();
    expect(await appDb.plans.toArray()).toEqual([expect.objectContaining({
      title: '完成季度报告', date: '2026-12-01', startDate: '2026-12-01', endDate: '2027-01-15',
    })]);

    fireEvent.change(screen.getByLabelText('计划日期'), { target: { value: '2027-01-01' } });
    const completion = await screen.findByRole('checkbox', { name: '完成：完成季度报告' });
    await user.click(completion);
    await waitFor(() => expect(completion).toBeChecked());

    await user.click(screen.getByRole('button', { name: '编辑计划：完成季度报告' }));
    const editForm = within(screen.getByRole('form', { name: '编辑计划' }));
    expect(editForm.getByLabelText('计划开始日期')).toHaveValue('2026-12-01');
    expect(editForm.getByLabelText('计划结束日期')).toHaveValue('2027-01-15');
    await user.clear(editForm.getByLabelText('计划名称'));
    await user.type(editForm.getByLabelText('计划名称'), '完成季度总结');
    await user.click(editForm.getByRole('button', { name: '保存修改' }));
    expect(await screen.findByRole('checkbox', { name: '完成：完成季度总结' })).toBeChecked();
    expect(await appDb.plans.get((await appDb.plans.toArray())[0].id)).toMatchObject({
      startDate: '2026-12-01', endDate: '2027-01-15', completed: true,
    });

    fireEvent.change(screen.getByLabelText('计划日期'), { target: { value: '2027-01-16' } });
    await waitFor(() => expect(screen.queryByText('完成季度总结')).not.toBeInTheDocument());
  });

  it('rejects a plan whose end date is earlier than its start date', async () => {
    const user = userEvent.setup();
    await renderTodayPage();
    await user.type(screen.getByLabelText('计划名称'), '无效日期范围');
    fireEvent.change(screen.getByLabelText('计划开始日期'), { target: { value: '2027-01-10' } });
    fireEvent.change(screen.getByLabelText('计划结束日期'), { target: { value: '2027-01-09' } });
    await user.click(screen.getByRole('button', { name: '添加计划' }));
    expect(screen.getByRole('alert')).toHaveTextContent('结束日期不能早于开始日期');
    expect(await appDb.plans.count()).toBe(0);
  });

  it('creates a plan with its selected date, time, and module', async () => {
    const user = userEvent.setup();
    await appDb.researchProjects.put({
      id: 'project-1', name: '课题 A', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderTodayPage();

    fireEvent.change(screen.getByLabelText('计划日期'), { target: { value: '2026-12-08' } });
    await user.type(screen.getByLabelText('计划名称'), '整理科研数据');
    await user.type(screen.getByLabelText('计划时间'), '09:30');
    await user.selectOptions(screen.getByLabelText('所属模块'), 'research');
    await user.selectOptions(screen.getByLabelText('关联内容'), 'research-project:project-1');
    await user.click(screen.getByRole('button', { name: '添加计划' }));

    expect(await screen.findByText('整理科研数据')).toBeVisible();
    const stored = await appDb.plans.toArray();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      date: '2026-12-08', time: '09:30', category: 'research', completed: false,
      link: { type: 'research-project', id: 'project-1' },
    });
  });

  it('rejects empty or whitespace-only titles and preserves long Chinese text', async () => {
    const user = userEvent.setup();
    await renderTodayPage();
    const title = screen.getByLabelText('计划名称');

    await user.click(screen.getByRole('button', { name: '添加计划' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请填写计划名称');
    await user.type(title, '   ');
    await user.click(screen.getByRole('button', { name: '添加计划' }));
    expect(await appDb.plans.count()).toBe(0);

    const longTitle = '整理本周科研数据并完成详细记录'.repeat(12);
    await user.clear(title);
    await user.type(title, longTitle);
    await user.click(screen.getByRole('button', { name: '添加计划' }));
    expect(await screen.findByText(longTitle)).toBeVisible();
    await waitFor(async () => expect((await appDb.plans.toArray())[0]?.title).toBe(longTitle));
  });

  it('edits a plan and synchronizes its completion state', async () => {
    const user = userEvent.setup();
    await renderTodayPage();
    await user.type(screen.getByLabelText('计划名称'), '初始计划');
    await user.click(screen.getByRole('button', { name: '添加计划' }));
    await screen.findByText('初始计划');

    await user.click(screen.getByRole('button', { name: '编辑计划：初始计划' }));
    const editForm = within(screen.getByRole('form', { name: '编辑计划' }));
    const title = editForm.getByLabelText('计划名称');
    await user.clear(title);
    await user.type(title, '更新后的计划');
    await user.click(editForm.getByRole('button', { name: '保存修改' }));

    expect(await screen.findByText('更新后的计划')).toBeVisible();
    const completion = screen.getByRole('checkbox', { name: '完成：更新后的计划' });
    await user.click(completion);
    await waitFor(async () => expect((await appDb.plans.toArray())[0]?.completed).toBe(true));
    expect(completion).toBeChecked();
  });

  it('filters by selected date and deletes the chosen plan', async () => {
    const user = userEvent.setup();
    await appDb.plans.put({
      id: 'yesterday', title: '昨天的计划', date: '2026-12-06', category: 'general', completed: false,
      createdAt: '2026-12-06T09:00:00.000Z', updatedAt: '2026-12-06T09:00:00.000Z',
    });
    await renderTodayPage();

    const date = screen.getByLabelText('计划日期');
    fireEvent.change(date, { target: { value: '2026-12-06' } });
    expect(await screen.findByText('昨天的计划')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '删除计划：昨天的计划' }));
    await waitFor(async () => expect(await appDb.plans.count()).toBe(0));
  });
});
