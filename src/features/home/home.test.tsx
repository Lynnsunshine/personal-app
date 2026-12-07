import 'fake-indexeddb/auto';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { appDb } from '../../data/database';
import { formatLocalDate } from '../../domain/dates';
import { repositories } from '../../data/repositories';
import { getHomeSummary } from './homeSummary';

const modules = import.meta.glob<{ HomePage: ComponentType } & { AppRoutes: ComponentType }>('./HomePage.tsx', { eager: false });
const appModules = import.meta.glob<{ AppRoutes: ComponentType }>('../../App.tsx');

async function renderHome() {
  const load = modules['./HomePage.tsx'];
  expect(load, 'HomePage has not been implemented yet').toBeDefined();
  if (!load) return null;
  const { HomePage } = await load();
  return render(<MemoryRouter><HomePage /></MemoryRouter>);
}

async function renderRoutes() {
  const load = appModules['../../App.tsx'];
  expect(load, 'AppRoutes has not been implemented yet').toBeDefined();
  if (!load) return null;
  const { AppRoutes } = await load();
  return render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>);
}

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('Home dashboard', () => {
  it('shows an active long-term plan and shares its completion state', async () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 10);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 10);
    const startDate = formatLocalDate(start);
    const endDate = formatLocalDate(end);
    await appDb.plans.put({
      id: 'long-term-home', title: '持续整理实验数据', date: startDate, startDate, endDate,
      category: 'research', completed: false, createdAt: now.toISOString(), updatedAt: now.toISOString(),
    });
    const user = userEvent.setup();
    await renderHome();
    const completion = await screen.findByRole('checkbox', { name: '完成：持续整理实验数据' });
    expect(completion).not.toBeChecked();
    await user.click(completion);
    await waitFor(async () => expect((await appDb.plans.get('long-term-home'))?.completed).toBe(true));
  });

  it('uses only a workout scheduled for the local weekday when no today plan is linked', async () => {
    const now = new Date().toISOString();
    const today = new Date();
    const day = today.getDay();
    await appDb.workoutPlans.bulkPut([
      { id: 'other-day', name: '其他日训练', weeklyDays: [(day + 1) % 7], exercises: [], createdAt: now, updatedAt: now },
      { id: 'today-day', name: '今天力量训练', weeklyDays: [day], exercises: [], createdAt: now, updatedAt: now },
    ]);
    const summary = await getHomeSummary(repositories, formatLocalDate(today), today);
    expect(summary.fitnessSummary.todayWorkout?.id).toBe('today-day');

    await appDb.workoutPlans.delete('today-day');
    const noScheduledWorkout = await getHomeSummary(repositories, formatLocalDate(today), today);
    expect(noScheduledWorkout.fitnessSummary.todayWorkout).toBeUndefined();
  });

  it('shows today plans, memos, and different summaries for all three modules', async () => {
    const now = new Date().toISOString();
    const today = formatLocalDate(new Date());
    await appDb.plans.put({ id: 'plan-home', title: '完成今天计划', date: today, category: 'general', completed: false, createdAt: now, updatedAt: now });
    await appDb.memos.put({ id: 'memo-home', content: '记得保存资料', displayTime: '15:30', createdAt: now, updatedAt: now });
    await appDb.learningTopics.put({ id: 'topic-home', name: '本地 AI', status: 'active', createdAt: now, updatedAt: now });
    await appDb.learningNotes.put({ id: 'note-home', title: '向量检索', topicId: 'topic-home', topicNameSnapshot: '本地 AI', date: today, content: '笔记内容', reviewStatus: 'needed', createdAt: now, updatedAt: now });
    await appDb.researchProjects.put({ id: 'research-home', name: '课题甲', status: 'active', nextMilestone: '完成测量', createdAt: now, updatedAt: now });
    await appDb.researchEntries.put({ id: 'entry-home', title: '样本观察', projectId: 'research-home', projectNameSnapshot: '课题甲', date: today, result: '趋势稳定', createdAt: now, updatedAt: now });
    await appDb.workoutPlans.put({ id: 'workout-home', name: '今日力量训练', exercises: [], weeklyDays: [new Date().getDay()], createdAt: now, updatedAt: now });
    await appDb.plans.put({ id: 'workout-plan-home', title: '今日力量训练', date: today, category: 'fitness', link: { type: 'workout-plan', id: 'workout-home' }, completed: false, createdAt: now, updatedAt: now });
    await appDb.workoutSessions.put({ id: 'session-home', date: today, planId: 'workout-home', planNameSnapshot: '今日力量训练', exercises: [{ id: 'squat', name: '深蹲', sets: [{ reps: 8, weight: 40 }] }], createdAt: now, updatedAt: now });
    expect((await getHomeSummary(repositories, today)).todayPlans.map((plan) => plan.id)).toEqual(expect.arrayContaining(['plan-home', 'workout-plan-home']));
    await renderHome();

    expect(await screen.findByRole('heading', { name: '首页总览' })).toBeVisible();
    expect(await screen.findByText('完成今天计划')).toBeVisible();
    expect(await screen.findByText('记得保存资料')).toBeVisible();
    const learning = await screen.findByRole('link', { name: /AI 学习/ });
    expect(within(learning).getByText('本地 AI')).toBeVisible();
    expect(within(learning).getByText('1 篇待复习')).toBeVisible();
    const research = await screen.findByRole('link', { name: /科研工作/ });
    expect(within(research).getByText('课题甲')).toBeVisible();
    expect(within(research).getByText('完成测量')).toBeVisible();
    const fitness = await screen.findByRole('link', { name: /健身计划/ });
    expect(within(fitness).getByText('本周训练：1 次')).toBeVisible();
    expect(within(fitness).getByText(/今日安排：今日力量训练/)).toBeVisible();
  });

  it('shows honest empty states and lets home actions sync with full pages', async () => {
    const user = userEvent.setup();
    await renderRoutes();
    expect(await screen.findByText('还没有今日计划')).toBeVisible();
    expect(screen.getByText('还没有快速备忘')).toBeVisible();
    expect(screen.getByText('还没有学习主题')).toBeVisible();
    expect(screen.getByText('还没有进行中的科研项目')).toBeVisible();
    expect(screen.getByText('还没有训练记录')).toBeVisible();

    await user.type(screen.getByLabelText('计划名称'), '首页创建的计划');
    await user.click(screen.getByRole('button', { name: '添加计划' }));
    expect(await screen.findByText('首页创建的计划')).toBeVisible();
    await user.type(screen.getByLabelText('备忘内容'), '首页创建的备忘');
    await user.click(screen.getByRole('button', { name: '添加备忘' }));
    expect(await screen.findByText('首页创建的备忘')).toBeVisible();

    await user.click(within(screen.getByRole('navigation', { name: '主导航' })).getByRole('link', { name: '今日计划' }));
    expect(await screen.findByText('首页创建的计划')).toBeVisible();
    await user.click(screen.getByRole('link', { name: '首页总览' }));
    expect(await screen.findByText('首页创建的计划')).toBeVisible();
    expect(await screen.findByText('首页创建的备忘')).toBeVisible();
    await waitFor(async () => expect(await appDb.plans.count()).toBe(1));
    expect(await appDb.memos.count()).toBe(1);
  });

  it('opens each module summary in its matching module', async () => {
    const now = new Date().toISOString();
    await appDb.learningTopics.put({ id: 'topic', name: '机器学习', status: 'active', createdAt: now, updatedAt: now });
    await appDb.researchProjects.put({ id: 'project', name: '实验项目', status: 'active', createdAt: now, updatedAt: now });
    await appDb.workoutPlans.put({ id: 'workout', name: '训练 A', weeklyDays: [new Date().getDay()], exercises: [], createdAt: now, updatedAt: now });
    const user = userEvent.setup();
    await renderRoutes();
    await user.click(await screen.findByRole('link', { name: /机器学习/ }));
    expect(await screen.findByRole('heading', { name: 'AI 学习' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: '首页总览' }));
    await user.click(await screen.findByRole('link', { name: /实验项目/ }));
    expect(await screen.findByRole('heading', { name: '科研工作' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: '首页总览' }));
    await user.click(await screen.findByRole('link', { name: /训练 A/ }));
    expect(await screen.findByRole('heading', { name: '健身计划' })).toBeVisible();
  });
});
