import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { createId } from '../../domain/id';
import type { Plan, PlanCategory, PlanLink } from '../../domain/models';
import { repositories } from '../../data/repositories';

const categoryLabels: Record<PlanCategory, string> = {
  general: '一般',
  learning: 'AI 学习',
  research: '科研工作',
  fitness: '健身计划',
};

type PlanFormProps = {
  selectedDate: string;
  initialPlan?: Plan;
  onSaved?: () => void;
  onCancel?: () => void;
};

function linkValue(link?: PlanLink): string {
  return link ? `${link.type}:${link.id}` : '';
}

export function PlanForm({ selectedDate, initialPlan, onSaved, onCancel }: PlanFormProps) {
  const [title, setTitle] = useState(initialPlan?.title ?? '');
  const [startDate, setStartDate] = useState(initialPlan?.startDate ?? initialPlan?.date ?? selectedDate);
  const [endDate, setEndDate] = useState(initialPlan?.endDate ?? initialPlan?.startDate ?? initialPlan?.date ?? selectedDate);
  const [time, setTime] = useState(initialPlan?.time ?? '');
  const [category, setCategory] = useState<PlanCategory>(initialPlan?.category ?? 'general');
  const [selectedLink, setSelectedLink] = useState(linkValue(initialPlan?.link));
  const [notes, setNotes] = useState(initialPlan?.notes ?? '');
  const [error, setError] = useState('');
  const topics = useLiveQuery(() => repositories.learningTopics.list(), [], []);
  const projects = useLiveQuery(() => repositories.researchProjects.list(), [], []);
  const workoutPlans = useLiveQuery(() => repositories.workoutPlans.list(), [], []);

  useEffect(() => {
    setTitle(initialPlan?.title ?? '');
    setStartDate(initialPlan?.startDate ?? initialPlan?.date ?? selectedDate);
    setEndDate(initialPlan?.endDate ?? initialPlan?.startDate ?? initialPlan?.date ?? selectedDate);
    setTime(initialPlan?.time ?? '');
    setCategory(initialPlan?.category ?? 'general');
    setSelectedLink(linkValue(initialPlan?.link));
    setNotes(initialPlan?.notes ?? '');
    setError('');
  }, [initialPlan, selectedDate]);

  const choices = category === 'learning'
    ? (topics ?? []).filter((item) => item.status === 'active').map((item) => ({ value: `learning-topic:${item.id}`, label: item.name }))
    : category === 'research'
      ? (projects ?? []).filter((item) => item.status === 'active').map((item) => ({ value: `research-project:${item.id}`, label: item.name }))
      : category === 'fitness'
        ? (workoutPlans ?? []).map((item) => ({ value: `workout-plan:${item.id}`, label: item.name }))
        : [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('请填写计划名称');
      return;
    }
    if (!startDate || !endDate) {
      setError('请选择计划开始和结束日期');
      return;
    }
    if (endDate < startDate) {
      setError('结束日期不能早于开始日期');
      return;
    }
    const [type, id] = selectedLink.split(':');
    const link = type && id ? { type: type as PlanLink['type'], id } as PlanLink : undefined;
    const now = new Date().toISOString();
    await repositories.plans.save({
      id: initialPlan?.id ?? createId(),
      title: cleanTitle,
      date: startDate,
      startDate,
      endDate,
      time: time || undefined,
      category,
      ...(link ? { link } : {}),
      notes: notes.trim() || undefined,
      completed: initialPlan?.completed ?? false,
      createdAt: initialPlan?.createdAt ?? now,
      updatedAt: now,
    });
    setError('');
    if (!initialPlan) {
      setTitle('');
      setStartDate(selectedDate);
      setEndDate(selectedDate);
      setTime('');
      setCategory('general');
      setSelectedLink('');
      setNotes('');
    }
    onSaved?.();
  }

  return (
    <form className="entry-form plan-form" onSubmit={handleSubmit} noValidate aria-label={initialPlan ? '编辑计划' : '新建计划'}>
      <label className="form-field">
        <span>计划名称</span>
        <input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} autoComplete="off" />
      </label>
      <div className="form-row plan-date-range">
        <label className="form-field"><span>开始日期</span><input aria-label="计划开始日期" type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setError(''); }} /></label>
        <label className="form-field"><span>结束日期</span><input aria-label="计划结束日期" type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setError(''); }} /></label>
      </div>
      <p className="plan-date-help">这段日期内的每一天都会显示该计划。</p>
      <div className="form-row">
        <label className="form-field">
          <span>计划时间</span>
          <input aria-label="计划时间" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </label>
        <label className="form-field">
          <span>所属模块</span>
          <select value={category} onChange={(event) => { setCategory(event.target.value as PlanCategory); setSelectedLink(''); }}>
            {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="form-field">
        <span>关联内容</span>
        <select aria-label="关联内容" value={selectedLink} onChange={(event) => setSelectedLink(event.target.value)}>
          <option value="">不关联</option>
          {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select>
      </label>
      <label className="form-field">
        <span>备注</span>
        <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit">{initialPlan ? '保存修改' : '添加计划'}</button>
        {onCancel && <button className="button quiet" type="button" onClick={onCancel}>取消</button>}
      </div>
    </form>
  );
}
