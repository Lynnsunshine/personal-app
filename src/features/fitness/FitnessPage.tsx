import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { repositories } from '../../data/repositories';
import { countSessionsThisWeek, formatLocalDate, getLocalWeekRange } from '../../domain/dates';
import { createId } from '../../domain/id';
import type { WorkoutExerciseLog, WorkoutPlan, WorkoutPlanExercise, WorkoutSession, WorkoutSet } from '../../domain/models';
import { getWorkoutCalendarWeeks } from './calendar';

export function FitnessPage() {
  const plans = useLiveQuery(() => repositories.workoutPlans.list(), [], []);
  const today = formatLocalDate(new Date());
  const week = getLocalWeekRange(new Date());
  const sessions = useLiveQuery(() => repositories.workoutSessions.listBetween(week.start, week.end), [week.start, week.end], []);
  const history = useLiveQuery(() => repositories.workoutSessions.listRecent(8), [], []);
  const allSessions = useLiveQuery(() => repositories.workoutSessions.list(), [], []);
  const todayPlans = useLiveQuery(() => repositories.plans.listByDate(today), [today], []);
  const [editing, setEditing] = useState<WorkoutPlan>();
  const [formOpen, setFormOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [sessionPlan, setSessionPlan] = useState<WorkoutPlan>();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [deleteTarget, setDeleteTarget] = useState<{ plan: WorkoutPlan; sessionCount: number; linkedPlanCount: number }>();

  async function askDelete(plan: WorkoutPlan) {
    const [linkedSessions, allPlans] = await Promise.all([repositories.workoutSessions.list(), repositories.plans.list()]);
    setDeleteTarget({ plan, sessionCount: linkedSessions.filter((session) => session.planId === plan.id).length,
      linkedPlanCount: allPlans.filter((item) => item.link?.type === 'workout-plan' && item.link.id === plan.id).length });
  }
  async function confirmDelete() {
    if (!deleteTarget) return;
    await repositories.workoutPlans.delete(deleteTarget.plan.id);
    setDeleteTarget(undefined);
    if (editing?.id === deleteTarget.plan.id) setEditing(undefined);
  }

  return <main className="page-content">
    <header className="page-header"><div><p className="eyebrow">每周安排 · 实际训练</p><h1>健身计划</h1><p className="page-subtitle">按周查看训练项目，完成训练时记录实际情况。</p></div><div className="fitness-header-actions"><button className="button quiet" type="button" onClick={() => setManagerOpen(true)}>管理训练计划</button><button className="button primary" type="button" onClick={() => { setEditing(undefined); setFormOpen(true); }}>新建训练计划</button></div></header>
    <section className="fitness-stats"><article className="surface fitness-stat"><span>本周训练</span><strong>{countSessionsThisWeek(sessions, new Date())} 次</strong><small>{week.start} 至 {week.end}</small></article><article className="surface fitness-stat"><span>今日训练安排</span><strong>{todayPlans.filter((item) => item.category === 'fitness').length} 项</strong><small>来自今日计划</small></article></section>
    <div className="fitness-columns calendar-layout">
      <section className="surface workout-calendar"><div className="section-heading"><div><h2>训练日历</h2><p>按已选星期重复显示计划名称</p></div><div className="date-nav"><button className="button quiet" type="button" aria-label="上个月" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() - 1, 1))}>‹</button><strong data-testid="workout-calendar-month">{new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' }).format(month)}</strong><button className="button quiet" type="button" aria-label="下个月" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() + 1, 1))}>›</button></div></div>
        <div className="workout-calendar-grid" role="grid" aria-label="训练日历"><div className="workout-calendar-weekdays" role="row">{'一二三四五六日'.split('').map((day) => <span role="columnheader" key={day}>{day}</span>)}</div>{getWorkoutCalendarWeeks(month).map((days, weekIndex) => <div className="workout-calendar-week" role="row" key={weekIndex}>{days.map((day) => {
          const date = formatLocalDate(day); const inMonth = day.getMonth() === month.getMonth();
          const scheduled = plans.filter((plan) => plan.weeklyDays?.includes(day.getDay()));
          const completed = (allSessions ?? []).filter((session) => session.date === date);
          return <div className={`workout-calendar-day${inMonth ? '' : ' outside-month'}`} role="gridcell" aria-label={date} key={date}><span className="calendar-day-number">{day.getDate()}</span>{scheduled.map((plan) => <button key={plan.id} className="calendar-workout-plan" type="button" aria-label={`记录训练：${plan.name}`} onClick={() => setSessionPlan(plan)}>{plan.name}</button>)}{completed.map((session) => <span className="calendar-workout-done" key={session.id} title="已完成训练">✓ {session.planNameSnapshot || '自主训练'}</span>)}</div>;
        })}</div>)}</div>
        {plans.some((plan) => !plan.weeklyDays?.length) && <section className="unscheduled-workouts" aria-label="待安排训练"><h3>待安排</h3><div>{plans.filter((plan) => !plan.weeklyDays?.length).map((plan) => <span className="calendar-workout-done unscheduled-workout" key={plan.id}>{plan.name}</span>)}</div></section>}
        {plans.length === 0 && <div className="empty-state compact"><strong>还没有训练计划</strong><span>新建一个计划后，可在日历里看到具体训练项目。</span></div>}
      </section>
      <section className="surface workout-history"><div className="section-heading"><div><h2>训练历史</h2><p>最近训练记录</p></div></div>
        {history.length === 0 ? <div className="empty-state compact"><strong>还没有训练记录</strong><span>从一个计划开始记录实际完成情况。</span></div> : <ul className="workout-history-list">{history.map((session) => <li className="workout-session" key={session.id}><div className="note-date">{session.date}</div><strong>{session.planNameSnapshot || '自主训练'}</strong></li>)}</ul>}
      </section>
    </div>
    {managerOpen && <div className="dialog-backdrop"><section className="surface dialog-card fitness-manager" role="dialog" aria-modal="true" aria-label="管理训练计划"><div className="section-heading"><h2>管理训练计划</h2><button className="icon-button" type="button" aria-label="关闭训练计划管理" onClick={() => setManagerOpen(false)}>关闭</button></div>{plans.length === 0 ? <p>还没有训练计划</p> : <ul className="workout-plan-list">{plans.map((plan) => <li className="workout-plan-card" key={plan.id}><div className="section-heading"><div><h3>{plan.name}</h3><p>{plan.exercises.length} 个动作</p></div><div className="topic-actions"><button className="icon-button" type="button" aria-label={`编辑计划：${plan.name}`} onClick={() => { setManagerOpen(false); setEditing(plan); setFormOpen(true); }}>编辑</button><button className="icon-button danger" type="button" aria-label={`删除计划：${plan.name}`} onClick={() => askDelete(plan)}>删除</button></div></div><ul>{plan.exercises.map((exercise) => <li key={exercise.id}>{exercise.name} · {exercise.targetSets} 组 × {exercise.targetReps} 次{exercise.targetWeight != null ? ` · ${exercise.targetWeight} kg` : ''}</li>)}</ul></li>)}</ul>}</section></div>}
    {formOpen && <WorkoutPlanForm key={editing?.id ?? 'new'} initialPlan={editing} onSaved={() => { setEditing(undefined); setFormOpen(false); }} onCancel={() => { setEditing(undefined); setFormOpen(false); }} />}
    {sessionPlan && <WorkoutSessionForm key={sessionPlan.id} plan={sessionPlan} onCancel={() => setSessionPlan(undefined)} onSaved={() => setSessionPlan(undefined)} />}
    {deleteTarget && <ConfirmDialog title="删除训练计划？" description={`删除“${deleteTarget.plan.name}”将保留 ${deleteTarget.sessionCount} 条训练记录，并移除 ${deleteTarget.linkedPlanCount} 项今日计划的关联。`} confirmLabel="确认删除计划" onConfirm={confirmDelete} onCancel={() => setDeleteTarget(undefined)} />}
  </main>;
}

type ExerciseDraft = { id?: string; name: string; sets: string; reps: string; weight: string };

function WorkoutPlanForm({ initialPlan, onSaved, onCancel }: { initialPlan?: WorkoutPlan; onSaved: () => void; onCancel: () => void }) {
  const [name, setName] = useState(initialPlan?.name ?? '');
  const [exercises, setExercises] = useState<ExerciseDraft[]>(() => initialPlan?.exercises.length
    ? initialPlan.exercises.map((exercise) => ({ id: exercise.id, name: exercise.name, sets: String(exercise.targetSets), reps: String(exercise.targetReps), weight: exercise.targetWeight?.toString() ?? '' }))
    : [{ name: '', sets: '3', reps: '10', weight: '' }]);
  const [weeklyDays, setWeeklyDays] = useState<number[]>(initialPlan?.weeklyDays ?? []);
  const [error, setError] = useState('');
  function updateExercise(index: number, patch: Partial<ExerciseDraft>) {
    setExercises((current) => current.map((exercise, i) => i === index ? { ...exercise, ...patch } : exercise));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError('请填写训练计划名称'); return; }
    if (exercises.some((exercise) => !exercise.name.trim())) { setError('请填写动作名称'); return; }
    if (exercises.some((exercise) => !Number.isInteger(Number(exercise.sets)) || Number(exercise.sets) <= 0 || !Number.isInteger(Number(exercise.reps)) || Number(exercise.reps) <= 0 || (exercise.weight && (!Number.isFinite(Number(exercise.weight)) || Number(exercise.weight) < 0)))) { setError('组数和次数必须为正整数，重量不能小于 0'); return; }
    const now = new Date().toISOString();
    const savedExercises: WorkoutPlanExercise[] = exercises.map((exercise) => ({ id: exercise.id ?? createId(), name: exercise.name.trim(), targetSets: Number(exercise.sets), targetReps: Number(exercise.reps), ...(exercise.weight ? { targetWeight: Number(exercise.weight) } : {}) }));
    await repositories.workoutPlans.save({ id: initialPlan?.id ?? createId(), name: name.trim(), weeklyDays, exercises: savedExercises, createdAt: initialPlan?.createdAt ?? now, updatedAt: now });
    setError(''); onSaved();
  }
  return <div className="dialog-backdrop"><form className="surface dialog-card session-dialog workout-plan-form" aria-label={initialPlan ? '编辑训练计划' : '新建训练计划'} onSubmit={save} noValidate>
    <label className="form-field"><span>训练计划名称</span><input value={name} onChange={(event) => { setName(event.target.value); setError(''); }} /></label>
    <fieldset className="weekday-picker"><legend>每周安排（可多选）</legend>{'一二三四五六日'.split('').map((label, index) => { const day = (index + 1) % 7; return <label key={day}><input type="checkbox" aria-label={`周${label}`} checked={weeklyDays.includes(day)} onChange={() => setWeeklyDays((current) => current.includes(day) ? current.filter((value) => value !== day) : [...current, day].sort((a, b) => a - b))} />周{label}</label>; })}</fieldset>
    <div className="workout-exercise-editor">{exercises.map((exercise, index) => <fieldset className="session-exercise" key={exercise.id ?? `new-${index}`}><legend>动作 {index + 1}</legend>
      <label className="form-field"><span>动作名称</span><input aria-label="动作名称" value={exercise.name} onChange={(event) => updateExercise(index, { name: event.target.value })} /></label>
      <div className="form-row"><label className="form-field"><span>目标组数</span><input aria-label="目标组数" type="number" min="1" value={exercise.sets} onChange={(event) => updateExercise(index, { sets: event.target.value })} /></label><label className="form-field"><span>目标次数</span><input aria-label="目标次数" type="number" min="1" value={exercise.reps} onChange={(event) => updateExercise(index, { reps: event.target.value })} /></label><label className="form-field"><span>目标重量（kg）</span><input aria-label="目标重量（kg）" type="number" min="0" value={exercise.weight} onChange={(event) => updateExercise(index, { weight: event.target.value })} /></label></div>
      {exercises.length > 1 && <button type="button" className="icon-button danger" aria-label={`移除动作 ${index + 1}`} onClick={() => setExercises((current) => current.filter((_, i) => i !== index))}>移除动作</button>}
    </fieldset>)}</div>
    <button type="button" className="button quiet" onClick={() => setExercises((current) => [...current, { name: '', sets: '3', reps: '10', weight: '' }])}>添加动作</button>
    {error && <p role="alert" className="form-error">{error}</p>}<div className="form-actions"><button type="submit" className="button primary">{initialPlan ? '保存修改' : '保存训练计划'}</button><button type="button" className="button quiet" onClick={onCancel}>取消</button></div>
  </form></div>;
}

function WorkoutSessionForm({ plan, onCancel, onSaved }: { plan: WorkoutPlan; onCancel: () => void; onSaved: () => void }) {
  const [logs, setLogs] = useState<WorkoutExerciseLog[]>(() => plan.exercises.map((exercise) => ({ id: exercise.id, name: exercise.name, sets: Array.from({ length: exercise.targetSets }, () => ({ reps: exercise.targetReps, ...(exercise.targetWeight != null ? { weight: exercise.targetWeight } : {}) })) })));
  const [error, setError] = useState('');
  function updateSet(exerciseIndex: number, setIndex: number, key: keyof WorkoutSet, value: string) {
    setLogs((current) => current.map((log, index) => index === exerciseIndex ? { ...log, sets: log.sets.map((set, i) => i === setIndex ? { ...set, [key]: value === '' && key === 'weight' ? undefined : Number(value) } : set) } : log));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (logs.some((exercise) => exercise.sets.some((set) => !Number.isFinite(set.reps) || set.reps <= 0 || (set.weight != null && set.weight < 0)))) { setError('每组次数必须大于 0，重量不能小于 0'); return; }
    const now = new Date().toISOString();
    const session: WorkoutSession = { id: createId(), date: formatLocalDate(new Date()), planId: plan.id, planNameSnapshot: plan.name, exercises: logs, createdAt: now, updatedAt: now };
    await repositories.workoutSessions.save(session); onSaved();
  }
  return <div className="dialog-backdrop"><form className="surface dialog-card session-dialog" aria-label="记录训练" onSubmit={save} noValidate><h2>记录训练：{plan.name}</h2>
    {logs.map((exercise, exerciseIndex) => <fieldset className="session-exercise" key={exercise.id}><legend>{exercise.name}</legend>{exercise.sets.map((set, setIndex) => <div className="form-row" key={`${exercise.id}-${setIndex}`}><label className="form-field"><span>第 {setIndex + 1} 组实际次数</span><input aria-label={`实际次数，第 ${setIndex + 1} 组`} type="number" min="1" value={set.reps} onChange={(event) => updateSet(exerciseIndex, setIndex, 'reps', event.target.value)} /></label><label className="form-field"><span>第 {setIndex + 1} 组实际重量（kg）</span><input aria-label={`实际重量（kg），第 ${setIndex + 1} 组`} type="number" min="0" value={set.weight ?? ''} onChange={(event) => updateSet(exerciseIndex, setIndex, 'weight', event.target.value)} /></label></div>)}</fieldset>)}
    {error && <p role="alert" className="form-error">{error}</p>}<div className="form-actions"><button type="submit" className="button primary">保存训练记录</button><button type="button" className="button quiet" onClick={onCancel}>取消</button></div></form></div>;
}
