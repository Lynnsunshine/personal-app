import 'fake-indexeddb/auto';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { appDb } from '../../data/database';
import { formatLocalDate, getLocalWeekRange } from '../../domain/dates';

const pageModules = import.meta.glob<{ FitnessPage: ComponentType }>('./FitnessPage.tsx');

async function renderFitnessPage() {
  const loadPage = pageModules['./FitnessPage.tsx'];
  expect(loadPage, 'FitnessPage has not been implemented yet').toBeDefined();
  if (!loadPage) return null;
  const { FitnessPage } = await loadPage();
  return render(<FitnessPage />);
}

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('Fitness Plan', () => {
  it('creates, edits, and deletes a workout plan with exercises', async () => {
    const user = userEvent.setup();
    await renderFitnessPage();
    await user.click(screen.getByRole('button', { name: '新建训练计划' }));
    const createForm = within(screen.getByRole('form', { name: '新建训练计划' }));
    await user.click(createForm.getByRole('button', { name: '保存训练计划' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请填写训练计划名称');
    await user.type(createForm.getByLabelText('训练计划名称'), '上肢力量');
    await user.type(createForm.getByLabelText('动作名称'), '卧推');
    await user.clear(createForm.getByLabelText('目标组数'));
    await user.type(createForm.getByLabelText('目标组数'), '4');
    await user.clear(createForm.getByLabelText('目标次数'));
    await user.type(createForm.getByLabelText('目标次数'), '8');
    await user.type(createForm.getByLabelText('目标重量（kg）'), '50');
    await user.click(createForm.getByLabelText('周一'));
    await user.click(createForm.getByLabelText('周五'));
    await user.click(createForm.getByRole('button', { name: '添加动作' }));
    const secondExercise = within(createForm.getByRole('group', { name: '动作 2' }));
    await user.type(secondExercise.getByLabelText('动作名称'), '划船');
    await user.clear(secondExercise.getByLabelText('目标组数'));
    await user.type(secondExercise.getByLabelText('目标组数'), '3');
    await user.click(createForm.getByRole('button', { name: '保存训练计划' }));
    expect(await screen.findAllByRole('button', { name: '记录训练：上肢力量' })).not.toHaveLength(0);
    expect(await appDb.workoutPlans.toArray()).toEqual([expect.objectContaining({
      name: '上肢力量', weeklyDays: [1, 5], exercises: [expect.objectContaining({ name: '卧推', targetSets: 4, targetReps: 8, targetWeight: 50 }), expect.objectContaining({ name: '划船', targetSets: 3 })],
    })]);

    await user.click(screen.getByRole('button', { name: '管理训练计划' }));
    await user.click(screen.getByRole('button', { name: '编辑计划：上肢力量' }));
    const form = within(screen.getByRole('form', { name: '编辑训练计划' }));
    await user.clear(form.getByLabelText('训练计划名称'));
    await user.type(form.getByLabelText('训练计划名称'), '上肢力量 A');
    await user.click(form.getByRole('button', { name: '保存修改' }));
    expect(await screen.findAllByRole('button', { name: '记录训练：上肢力量 A' })).not.toHaveLength(0);
    await user.click(screen.getByRole('button', { name: '管理训练计划' }));
    await user.click(screen.getByRole('button', { name: '删除计划：上肢力量 A' }));
    expect(await screen.findByRole('alertdialog')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '确认删除计划' }));
    await waitFor(async () => expect(await appDb.workoutPlans.count()).toBe(0));
  });

  it('shows scheduled plan names and actual sessions on a month grid without exercise details', async () => {
    const today = new Date();
    const date = formatLocalDate(today);
    const now = new Date().toISOString();
    await appDb.workoutPlans.bulkPut([
      { id: 'scheduled', name: '日历力量', weeklyDays: [today.getDay()], exercises: [{ id: 'e1', name: '不显示的卧推', targetSets: 3, targetReps: 8 }], createdAt: now, updatedAt: now },
      { id: 'unscheduled', name: '待安排训练', exercises: [{ id: 'e2', name: '不显示的划船', targetSets: 2, targetReps: 12 }], createdAt: now, updatedAt: now },
    ]);
    await appDb.workoutSessions.put({
      id: 'session-today', date, planId: 'scheduled', planNameSnapshot: '日历力量',
      exercises: [{ id: 'e1', name: '不显示的卧推', sets: [{ reps: 8 }] }], createdAt: now, updatedAt: now,
    });
    await renderFitnessPage();

    expect(await screen.findByRole('heading', { name: '训练日历' })).toBeVisible();
    expect(screen.getAllByText('日历力量').length).toBeGreaterThan(0);
    expect(screen.getByText('待安排')).toBeVisible();
    const calendar = screen.getByRole('grid', { name: '训练日历' });
    expect(within(calendar).getByText(/✓ 日历力量/)).toBeVisible();
    expect(within(calendar).queryByText('不显示的卧推')).not.toBeInTheDocument();
    expect(within(calendar).queryByText('不显示的划船')).not.toBeInTheDocument();

    const currentMonth = screen.getByTestId('workout-calendar-month').textContent;
    await userEvent.setup().click(screen.getByRole('button', { name: '下个月' }));
    expect(screen.getByTestId('workout-calendar-month').textContent).not.toBe(currentMonth);
  });

  it('validates positive exercise values and records actual session sets and reps', async () => {
    const user = userEvent.setup();
    await appDb.workoutPlans.put({
      id: 'plan-1', name: '力量训练', weeklyDays: [new Date().getDay()], exercises: [{ id: 'exercise-1', name: '深蹲', targetSets: 3, targetReps: 10, targetWeight: 30 }],
      createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderFitnessPage();
    await screen.findAllByRole('button', { name: '记录训练：力量训练' });
    await user.click(within(screen.getByRole('grid', { name: '训练日历' })).getAllByRole('button', { name: '记录训练：力量训练' })[0]);
    expect(screen.getByLabelText('实际次数，第 1 组')).toHaveValue(10);
    await user.clear(screen.getByLabelText('实际次数，第 1 组'));
    await user.type(screen.getByLabelText('实际次数，第 1 组'), '0');
    await user.click(screen.getByRole('button', { name: '保存训练记录' }));
    expect(screen.getByRole('alert')).toHaveTextContent('每组次数必须大于 0');
    await user.clear(screen.getByLabelText('实际次数，第 1 组'));
    await user.type(screen.getByLabelText('实际次数，第 1 组'), '8');
    await user.clear(screen.getByLabelText('实际重量（kg），第 1 组'));
    await user.type(screen.getByLabelText('实际重量（kg），第 1 组'), '32');
    await user.click(screen.getByRole('button', { name: '保存训练记录' }));
    expect(await screen.findByText('训练历史')).toBeVisible();
    expect(await appDb.workoutSessions.toArray()).toEqual(expect.arrayContaining([expect.objectContaining({
      planId: 'plan-1', exercises: [expect.objectContaining({ name: '深蹲', sets: expect.arrayContaining([expect.objectContaining({ reps: 8, weight: 32 })]) })],
    })]));
  });

  it('counts this local week, lists recent history, and preserves sessions when a plan is deleted', async () => {
    const user = userEvent.setup();
    const today = new Date();
    const { start, end } = getLocalWeekRange(today);
    const beforeWeek = new Date(`${start}T12:00:00`);
    beforeWeek.setDate(beforeWeek.getDate() - 1);
    const outsideDate = formatLocalDate(beforeWeek);
    await appDb.workoutPlans.put({
      id: 'plan-delete', name: '旧计划', exercises: [], createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.plans.put({
      id: 'linked-plan', title: '下次训练', date: today.toLocaleDateString('sv-SE'), category: 'fitness',
      link: { type: 'workout-plan', id: 'plan-delete' }, completed: false, createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.workoutSessions.bulkPut([
      { id: 'session-this-week', date: today.toLocaleDateString('sv-SE'), planId: 'plan-delete', planNameSnapshot: '旧计划', exercises: [], createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' },
      { id: 'session-outside', date: outsideDate, planNameSnapshot: '', exercises: [], createdAt: '2026-12-06T08:00:00.000Z', updatedAt: '2026-12-06T08:00:00.000Z' },
    ]);
    expect(start <= today.toLocaleDateString('sv-SE') && today.toLocaleDateString('sv-SE') <= end).toBe(true);
    await renderFitnessPage();
    expect(await screen.findByText('本周训练')).toBeVisible();
    expect(await screen.findByText('1 次')).toBeVisible();
    const historyPanel = screen.getByRole('heading', { name: '训练历史' }).closest('section');
    expect(historyPanel).not.toBeNull();
    expect(within(historyPanel as HTMLElement).getByText('旧计划')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '管理训练计划' }));
    await user.click(screen.getByRole('button', { name: '删除计划：旧计划' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('1 条训练记录');
    await user.click(screen.getByRole('button', { name: '确认删除计划' }));
    await waitFor(async () => {
      expect(await appDb.workoutPlans.count()).toBe(0);
      expect(await appDb.workoutSessions.get('session-this-week')).toMatchObject({ planNameSnapshot: '旧计划' });
      expect((await appDb.workoutSessions.get('session-this-week'))?.planId).toBeUndefined();
      expect((await appDb.plans.get('linked-plan'))?.link).toBeUndefined();
    });
  });
});
