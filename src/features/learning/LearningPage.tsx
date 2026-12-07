import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { createId } from '../../domain/id';
import { formatLocalDate } from '../../domain/dates';
import type { LearningNote, LearningTopic } from '../../domain/models';
import { repositories } from '../../data/repositories';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export function LearningPage() {
  const topics = useLiveQuery(() => repositories.learningTopics.list(), [], []);
  const [selectedTopicId, setSelectedTopicId] = useState<string>();
  const [editingTopic, setEditingTopic] = useState<LearningTopic>();
  const [topicName, setTopicName] = useState('');
  const [goal, setGoal] = useState('');
  const [topicError, setTopicError] = useState('');
  const [editingNote, setEditingNote] = useState<LearningNote>();
  const [deleteTarget, setDeleteTarget] = useState<{ topic: LearningTopic; noteCount: number; planCount: number }>();
  const selectedTopic = topics.find((topic) => topic.id === selectedTopicId);
  const topicNotes = useLiveQuery(
    () => selectedTopicId ? repositories.learningNotes.listByTopic(selectedTopicId) : repositories.learningNotes.listUnassigned(),
    [selectedTopicId],
    [],
  );
  const unassignedNotes = useLiveQuery(() => repositories.learningNotes.listUnassigned(), [], []);
  const notes = selectedTopicId ? [...topicNotes, ...unassignedNotes] : unassignedNotes;

  useEffect(() => {
    if (!selectedTopicId && topics.length > 0) {
      setSelectedTopicId((topics.find((topic) => topic.status === 'active') ?? topics[0]).id);
    } else if (selectedTopicId && !topics.some((topic) => topic.id === selectedTopicId)) {
      setSelectedTopicId(undefined);
    }
  }, [selectedTopicId, topics]);

  useEffect(() => {
    setTopicName(editingTopic?.name ?? '');
    setGoal(editingTopic?.goal ?? '');
    setTopicError('');
  }, [editingTopic]);

  async function saveTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = topicName.trim();
    if (!cleanName) {
      setTopicError('请填写学习主题名称');
      return;
    }
    const now = new Date().toISOString();
    const topic: LearningTopic = {
      id: editingTopic?.id ?? createId(),
      name: cleanName,
      goal: goal.trim() || undefined,
      status: editingTopic?.status ?? 'active',
      createdAt: editingTopic?.createdAt ?? now,
      updatedAt: now,
    };
    await repositories.learningTopics.save(topic);
    setSelectedTopicId(topic.id);
    setEditingTopic(undefined);
    setTopicName('');
    setGoal('');
    setTopicError('');
  }

  async function askDelete(topic: LearningTopic) {
    const [topicNotes, plans] = await Promise.all([repositories.learningNotes.listByTopic(topic.id), repositories.plans.list()]);
    const planCount = plans.filter((plan) => plan.link?.type === 'learning-topic' && plan.link.id === topic.id).length;
    setDeleteTarget({ topic, noteCount: topicNotes.length, planCount });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await repositories.learningTopics.delete(deleteTarget.topic.id);
    setDeleteTarget(undefined);
    if (editingTopic?.id === deleteTarget.topic.id) setEditingTopic(undefined);
    if (selectedTopicId === deleteTarget.topic.id) setSelectedTopicId(undefined);
  }

  return (
    <main className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">主题 · 笔记 · 复习</p><h1>AI 学习</h1><p className="page-subtitle">围绕学习主题积累笔记，标记需要回顾的内容。</p></div>
      </header>
      <div className="module-columns">
        <section className="surface topic-panel">
          <div className="section-heading"><div><h2>学习主题</h2><p>{topics.filter((topic) => topic.status === 'active').length} 个进行中</p></div></div>
          <form className="entry-form topic-form" aria-label={editingTopic ? '编辑学习主题' : '新建学习主题'} onSubmit={saveTopic} noValidate>
            <label className="form-field"><span>学习主题名称</span><input value={topicName} onChange={(event) => { setTopicName(event.target.value); setTopicError(''); }} autoComplete="off" /></label>
            <label className="form-field"><span>学习目标</span><textarea rows={2} value={goal} onChange={(event) => setGoal(event.target.value)} /></label>
            {topicError && <p className="form-error" role="alert">{topicError}</p>}
            <div className="form-actions">
              <button className="button primary" type="submit">{editingTopic ? '保存修改' : '添加学习主题'}</button>
              {editingTopic && <button className="button quiet" type="button" onClick={() => setEditingTopic(undefined)}>取消</button>}
            </div>
          </form>
          <ul className="topic-list">
            {topics.map((topic) => (
              <li className={`topic-row${selectedTopicId === topic.id ? ' selected' : ''}`} key={topic.id}>
                <button className="topic-select" type="button" aria-label={`打开主题：${topic.name}`} onClick={() => { setSelectedTopicId(topic.id); setEditingNote(undefined); }}>
                  <strong>{topic.name}</strong><span>{topic.goal || (topic.status === 'archived' ? '已归档' : '暂无学习目标')}</span>
                </button>
                <div className="topic-actions">
                  <button className="icon-button" type="button" aria-label={`编辑主题：${topic.name}`} onClick={() => setEditingTopic(topic)}>编辑</button>
                  <button className="icon-button" type="button" aria-label={`${topic.status === 'active' ? '归档' : '恢复'}主题：${topic.name}`} onClick={() => repositories.learningTopics.setStatus(topic.id, topic.status === 'active' ? 'archived' : 'active')}>{topic.status === 'active' ? '归档' : '恢复'}</button>
                  <button className="icon-button danger" type="button" aria-label={`删除主题：${topic.name}`} onClick={() => askDelete(topic)}>删除</button>
                </div>
              </li>
            ))}
          </ul>
          {topics.length === 0 && <div className="empty-state compact"><strong>还没有学习主题</strong><span>添加一个主题开始积累学习记录。</span></div>}
        </section>

        <section className="surface learning-notes-panel">
          <div className="section-heading"><div><h2>{selectedTopic?.name ?? '未归类笔记'}</h2><p>{selectedTopic ? '学习记录与复习状态' : '删除主题后保留的笔记仍可在这里查看。'}</p></div></div>
          {(selectedTopic || notes.length === 0) && (
            <NoteForm key={editingNote?.id ?? selectedTopicId ?? 'unassigned'} topic={selectedTopic} initialNote={editingNote} onSaved={() => setEditingNote(undefined)} onCancel={editingNote ? () => setEditingNote(undefined) : undefined} />
          )}
          {notes.length === 0 ? <div className="empty-state compact"><strong>{selectedTopic ? '这个主题还没有笔记' : '还没有未归类笔记'}</strong><span>记录一次学习过程，方便以后复习。</span></div> : (
            <ul className="learning-note-list">
              {notes.map((note) => (
                <li className="learning-note" key={note.id}>
                  <div className="note-date">{note.date}</div>
                  <div className="note-body"><strong>{note.title}</strong><span>{note.topicNameSnapshot || selectedTopic?.name || '未归类'} · {note.reviewStatus === 'needed' ? '待复习' : '已复习'}</span><p>{note.content}</p></div>
                  <div className="record-actions note-actions">
                    <button className="button quiet" type="button" aria-label={`标记为${note.reviewStatus === 'needed' ? '已复习' : '待复习'}：${note.title}`} onClick={() => repositories.learningNotes.setReviewStatus(note.id, note.reviewStatus === 'needed' ? 'done' : 'needed')}>{note.reviewStatus === 'needed' ? '标记已复习' : '待复习'}</button>
                    <button className="icon-button" type="button" aria-label={`编辑学习记录：${note.title}`} onClick={() => setEditingNote(note)}>编辑</button>
                    <button className="icon-button danger" type="button" aria-label={`删除学习记录：${note.title}`} onClick={() => repositories.learningNotes.delete(note.id)}>删除</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {deleteTarget && <ConfirmDialog
        title="删除学习主题"
        description={`“${deleteTarget.topic.name}”有 ${deleteTarget.noteCount} 条笔记和 ${deleteTarget.planCount} 项关联计划。笔记会保留并解除关联，关联计划会保留但移除主题关联。继续删除吗？`}
        confirmLabel="确认删除主题"
        onCancel={() => setDeleteTarget(undefined)}
        onConfirm={confirmDelete}
      />}
    </main>
  );
}

function NoteForm({ topic, initialNote, onSaved, onCancel }: {
  topic?: LearningTopic;
  initialNote?: LearningNote;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initialNote?.title ?? '');
  const [date, setDate] = useState(initialNote?.date ?? formatLocalDate(new Date()));
  const [content, setContent] = useState(initialNote?.content ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    setTitle(initialNote?.title ?? '');
    setDate(initialNote?.date ?? formatLocalDate(new Date()));
    setContent(initialNote?.content ?? '');
    setError('');
  }, [initialNote, topic?.id]);

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle) { setError('请填写笔记标题'); return; }
    if (!date) { setError('请选择学习日期'); return; }
    if (!cleanContent) { setError('请填写学习内容'); return; }
    const now = new Date().toISOString();
    await repositories.learningNotes.save({
      id: initialNote?.id ?? createId(),
      title: cleanTitle,
      topicId: topic?.id ?? initialNote?.topicId,
      topicNameSnapshot: topic?.name ?? initialNote?.topicNameSnapshot ?? '',
      date,
      content: cleanContent,
      reviewStatus: initialNote?.reviewStatus ?? 'needed',
      createdAt: initialNote?.createdAt ?? now,
      updatedAt: now,
    });
    setError('');
    if (!initialNote) { setTitle(''); setContent(''); }
    onSaved();
  }

  return (
    <form className="entry-form note-form" aria-label={initialNote ? '编辑学习记录' : '新建学习记录'} onSubmit={saveNote} noValidate>
      <div className="form-row">
        <label className="form-field"><span>笔记标题</span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} autoComplete="off" /></label>
        <label className="form-field"><span>学习日期</span><input type="date" aria-label="学习日期" value={date} onChange={(event) => { setDate(event.target.value); setError(''); }} /></label>
      </div>
      <label className="form-field"><span>学习内容</span><textarea rows={3} value={content} onChange={(event) => { setContent(event.target.value); setError(''); }} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit">{initialNote ? '保存修改' : '添加学习记录'}</button>
        {onCancel && <button className="button quiet" type="button" onClick={onCancel}>取消</button>}
      </div>
    </form>
  );
}
