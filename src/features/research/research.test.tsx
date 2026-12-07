import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { appDb } from '../../data/database';
import { formatLocalDate } from '../../domain/dates';

const pageModules = import.meta.glob<{ ResearchPage: ComponentType }>('./ResearchPage.tsx');

async function renderResearchPage() {
  const loadPage = pageModules['./ResearchPage.tsx'];
  expect(loadPage, 'ResearchPage has not been implemented yet').toBeDefined();
  if (!loadPage) return null;
  const { ResearchPage } = await loadPage();
  return render(<ResearchPage />);
}

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('Research Work', () => {
  it('creates, edits, and archives a research project', async () => {
    const user = userEvent.setup();
    await renderResearchPage();

    await user.click(screen.getByRole('button', { name: '添加科研项目' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请填写科研项目名称');
    await user.type(screen.getByLabelText('科研项目名称'), '课题 A');
    await user.type(screen.getByLabelText('研究目标'), '完成初步研究');
    await user.type(screen.getByLabelText('研究阶段'), '数据收集');
    await user.type(screen.getByLabelText('下一里程碑'), '完成数据整理');
    await user.click(screen.getByRole('button', { name: '添加科研项目' }));
    expect(await screen.findByRole('heading', { name: '课题 A' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: '编辑项目：课题 A' }));
    const editForm = within(screen.getByRole('form', { name: '编辑科研项目' }));
    await user.clear(editForm.getByLabelText('下一里程碑'));
    await user.type(editForm.getByLabelText('下一里程碑'), '提交阶段报告');
    await user.click(editForm.getByRole('button', { name: '保存修改' }));
    await waitFor(async () => expect((await appDb.researchProjects.toArray())[0]?.nextMilestone).toBe('提交阶段报告'));

    await user.click(screen.getByRole('button', { name: '归档项目：课题 A' }));
    await waitFor(async () => expect((await appDb.researchProjects.toArray())[0]?.status).toBe('archived'));
  });

  it('creates a dated research entry and schedules its next step without duplicating the entry', async () => {
    const user = userEvent.setup();
    await appDb.researchProjects.put({
      id: 'project-1', name: '课题 A', goal: '完成初步研究', status: 'active', nextMilestone: '完成测量',
      createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderResearchPage();
    await screen.findByRole('heading', { name: '课题 A' });

    await user.type(screen.getByLabelText('研究记录标题'), '第一轮实验观察');
    await user.type(screen.getByLabelText('过程与观察'), '完成样本测量，记录温度变化。');
    await user.type(screen.getByLabelText('研究结果'), '得到初步趋势');
    await user.type(screen.getByLabelText('下一步'), '下周完成数据分析');
    fireEvent.change(screen.getByLabelText('研究日期'), { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: '添加研究记录' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请选择研究日期');
    expect(await appDb.researchEntries.count()).toBe(0);
    fireEvent.change(screen.getByLabelText('研究日期'), { target: { value: formatLocalDate(new Date()) } });
    await user.click(screen.getByRole('button', { name: '添加研究记录' }));

    expect(await screen.findByText('第一轮实验观察')).toBeVisible();
    expect(await appDb.researchEntries.count()).toBe(1);
    await user.click(screen.getByRole('button', { name: '加入今日计划：下周完成数据分析' }));
    await waitFor(async () => expect(await appDb.plans.count()).toBe(1));
    expect(await appDb.plans.toArray()).toEqual([expect.objectContaining({
      title: '下周完成数据分析', category: 'research', link: { type: 'research-project', id: 'project-1' },
    })]);
    expect(await appDb.researchEntries.count()).toBe(1);
  });

  it('edits and deletes an individual research entry', async () => {
    const user = userEvent.setup();
    await appDb.researchProjects.put({
      id: 'project-1', name: '课题 A', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.researchEntries.put({
      id: 'entry-1', title: '旧记录', projectId: 'project-1', projectNameSnapshot: '课题 A', date: '2026-12-07',
      process: '旧过程', result: '旧结果', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderResearchPage();
    await screen.findByText('旧记录');

    await user.click(screen.getByRole('button', { name: '编辑研究记录：旧记录' }));
    const editForm = within(screen.getByRole('form', { name: '编辑研究记录' }));
    await user.clear(editForm.getByLabelText('研究记录标题'));
    await user.type(editForm.getByLabelText('研究记录标题'), '更新后的记录');
    await user.click(editForm.getByRole('button', { name: '保存修改' }));
    expect(await screen.findByText('更新后的记录')).toBeVisible();

    await user.click(screen.getByRole('button', { name: '删除研究记录：更新后的记录' }));
    await waitFor(async () => expect(await appDb.researchEntries.count()).toBe(0));
  });

  it('deletes a project only after confirmation and preserves entries while detaching plans', async () => {
    const user = userEvent.setup();
    await appDb.researchProjects.put({
      id: 'project-linked', name: '需删除的课题', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.researchEntries.put({
      id: 'entry-linked', title: '保留的研究记录', projectId: 'project-linked', projectNameSnapshot: '需删除的课题',
      date: '2026-12-07', process: '记录过程', result: '记录结果', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.plans.put({
      id: 'plan-linked', title: '继续研究', date: '2026-12-07', category: 'research',
      link: { type: 'research-project', id: 'project-linked' }, completed: false,
      createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderResearchPage();
    await screen.findByRole('heading', { name: '需删除的课题' });

    await user.click(screen.getByRole('button', { name: '删除项目：需删除的课题' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('1 条研究记录');
    await user.click(screen.getByRole('button', { name: '确认删除项目' }));
    await waitFor(async () => {
      expect(await appDb.researchProjects.count()).toBe(0);
      expect(await appDb.researchEntries.get('entry-linked')).toMatchObject({ projectNameSnapshot: '需删除的课题' });
      expect((await appDb.researchEntries.get('entry-linked'))?.projectId).toBeUndefined();
      expect((await appDb.plans.get('plan-linked'))?.link).toBeUndefined();
    });
    expect(await screen.findByText('保留的研究记录')).toBeVisible();
  });
});
