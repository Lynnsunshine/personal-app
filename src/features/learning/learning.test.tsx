import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { appDb } from '../../data/database';

const pageModules = import.meta.glob<{ LearningPage: ComponentType }>('./LearningPage.tsx');

async function renderLearningPage() {
  const loadPage = pageModules['./LearningPage.tsx'];
  expect(loadPage, 'LearningPage has not been implemented yet').toBeDefined();
  if (!loadPage) return null;
  const { LearningPage } = await loadPage();
  return render(<LearningPage />);
}

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('AI Learning', () => {
  it('creates and edits a learning topic', async () => {
    const user = userEvent.setup();
    await renderLearningPage();

    await user.type(screen.getByLabelText('学习主题名称'), '机器学习基础');
    await user.type(screen.getByLabelText('学习目标'), '理解常见模型');
    await user.click(screen.getByRole('button', { name: '添加学习主题' }));
    expect(await screen.findByRole('heading', { name: '机器学习基础' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: '编辑主题：机器学习基础' }));
    const editForm = within(screen.getByRole('form', { name: '编辑学习主题' }));
    await user.clear(editForm.getByLabelText('学习主题名称'));
    await user.type(editForm.getByLabelText('学习主题名称'), '机器学习与深度学习');
    await user.click(editForm.getByRole('button', { name: '保存修改' }));
    expect(await screen.findByRole('heading', { name: '机器学习与深度学习' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: '归档主题：机器学习与深度学习' }));
    await waitFor(async () => expect((await appDb.learningTopics.get((await appDb.learningTopics.toArray())[0]!.id))?.status).toBe('archived'));
  });

  it('creates a dated note under the selected topic and changes its review state', async () => {
    const user = userEvent.setup();
    await appDb.learningTopics.put({
      id: 'topic-1', name: '大语言模型', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderLearningPage();
    await screen.findByRole('heading', { name: '大语言模型' });

    await user.type(screen.getByLabelText('笔记标题'), '注意力机制');
    await user.type(screen.getByLabelText('学习内容'), 'Query、Key 和 Value 参与注意力计算。');
    await user.click(screen.getByRole('button', { name: '添加学习记录' }));
    expect(await screen.findByText('注意力机制')).toBeVisible();
    expect(await appDb.learningNotes.count()).toBe(1);

    await user.click(screen.getByRole('button', { name: '标记为已复习：注意力机制' }));
    expect(await screen.findByRole('button', { name: '标记为待复习：注意力机制' })).toBeVisible();
    await waitFor(async () => expect((await appDb.learningNotes.toArray())[0]?.reviewStatus).toBe('done'));

    await user.click(screen.getByRole('button', { name: '编辑学习记录：注意力机制' }));
    const editForm = within(screen.getByRole('form', { name: '编辑学习记录' }));
    await user.clear(editForm.getByLabelText('笔记标题'));
    await user.type(editForm.getByLabelText('笔记标题'), '复习后的注意力机制');
    await user.click(editForm.getByRole('button', { name: '保存修改' }));
    expect(await screen.findByText('复习后的注意力机制')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '删除学习记录：复习后的注意力机制' }));
    await waitFor(async () => expect(await appDb.learningNotes.count()).toBe(0));
  });

  it('rejects blank names and preserves long Chinese learning notes', async () => {
    const user = userEvent.setup();
    await renderLearningPage();

    await user.click(screen.getByRole('button', { name: '添加学习主题' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请填写学习主题名称');
    const topicName = screen.getByLabelText('学习主题名称');
    await user.type(topicName, '   ');
    await user.click(screen.getByRole('button', { name: '添加学习主题' }));
    expect(await appDb.learningTopics.count()).toBe(0);

    const longTitle = '人工智能学习要点'.repeat(10);
    await user.clear(topicName);
    await user.type(topicName, longTitle);
    await user.click(screen.getByRole('button', { name: '添加学习主题' }));
    expect(await screen.findByRole('heading', { name: longTitle })).toBeVisible();

    const longContent = '记录注意力机制的核心概念与个人理解。'.repeat(12);
    await user.type(screen.getByLabelText('笔记标题'), '长内容笔记');
    await user.type(screen.getByLabelText('学习内容'), longContent);
    fireEvent.change(screen.getByLabelText('学习日期'), { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: '添加学习记录' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请选择学习日期');
    expect(await appDb.learningNotes.count()).toBe(0);
    fireEvent.change(screen.getByLabelText('学习日期'), { target: { value: '2026-12-07' } });
    await user.click(screen.getByRole('button', { name: '添加学习记录' }));
    expect(await screen.findByText(longContent)).toBeVisible();
  });

  it('deletes a topic only after confirmation and preserves notes while detaching plans', async () => {
    const user = userEvent.setup();
    await appDb.learningTopics.put({
      id: 'topic-linked', name: '需要删除的主题', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.learningNotes.put({
      id: 'note-linked', title: '保留的笔记', topicId: 'topic-linked', topicNameSnapshot: '需要删除的主题',
      date: '2026-12-07', content: '笔记正文', reviewStatus: 'needed', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await appDb.plans.put({
      id: 'plan-linked', title: '学习复习', date: '2026-12-07', category: 'learning',
      link: { type: 'learning-topic', id: 'topic-linked' }, completed: false,
      createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z',
    });
    await renderLearningPage();
    await screen.findByRole('heading', { name: '需要删除的主题' });

    await user.click(screen.getByRole('button', { name: '删除主题：需要删除的主题' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('1 条笔记');
    expect(await appDb.learningTopics.count()).toBe(1);
    await user.click(screen.getByRole('button', { name: '确认删除主题' }));

    await waitFor(async () => {
      expect(await appDb.learningTopics.count()).toBe(0);
      expect(await appDb.learningNotes.get('note-linked')).toMatchObject({ topicNameSnapshot: '需要删除的主题' });
      expect((await appDb.learningNotes.get('note-linked'))?.topicId).toBeUndefined();
      expect((await appDb.plans.get('plan-linked'))?.link).toBeUndefined();
    });
    expect(await screen.findByText('保留的笔记')).toBeVisible();
  });
});
