import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { createId } from '../../domain/id';
import { formatLocalDate } from '../../domain/dates';
import type { Plan, PlanLink, ResearchEntry, ResearchProject } from '../../domain/models';
import { repositories } from '../../data/repositories';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export function ResearchPage() {
  const projects = useLiveQuery(() => repositories.researchProjects.list(), [], []);
  const today = formatLocalDate(new Date());
  const todayPlans = useLiveQuery(() => repositories.plans.listByDate(today), [today], []);
  const [selectedProjectId, setSelectedProjectId] = useState<string>();
  const [editingProject, setEditingProject] = useState<ResearchProject>();
  const [editingEntry, setEditingEntry] = useState<ResearchEntry>();
  const [deleteTarget, setDeleteTarget] = useState<{ project: ResearchProject; entryCount: number; planCount: number }>();
  const projectEntries = useLiveQuery(
    () => selectedProjectId ? repositories.researchEntries.listByProject(selectedProjectId) : repositories.researchEntries.listUnassigned(),
    [selectedProjectId],
    [],
  );
  const unassignedEntries = useLiveQuery(() => repositories.researchEntries.listUnassigned(), [], []);
  const entries = selectedProjectId ? [...projectEntries, ...unassignedEntries] : unassignedEntries;
  const selectedProject = projects.find((project) => project.id === selectedProjectId);

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId((projects.find((project) => project.status === 'active') ?? projects[0]).id);
    } else if (selectedProjectId && !projects.some((project) => project.id === selectedProjectId)) {
      setSelectedProjectId(undefined);
    }
  }, [selectedProjectId, projects]);

  async function askDelete(project: ResearchProject) {
    const [projectEntriesForDelete, allPlans] = await Promise.all([
      repositories.researchEntries.listByProject(project.id),
      repositories.plans.list(),
    ]);
    const planCount = allPlans.filter((plan) => plan.link?.type === 'research-project' && plan.link.id === project.id).length;
    setDeleteTarget({ project, entryCount: projectEntriesForDelete.length, planCount });
  }

  async function confirmDeleteProject() {
    if (!deleteTarget) return;
    await repositories.researchProjects.delete(deleteTarget.project.id);
    setDeleteTarget(undefined);
    if (editingProject?.id === deleteTarget.project.id) setEditingProject(undefined);
    if (selectedProjectId === deleteTarget.project.id) setSelectedProjectId(undefined);
  }

  async function scheduleNextStep(entry: ResearchEntry) {
    const projectId = entry.projectId ?? selectedProjectId;
    if (!projectId || !entry.nextStep?.trim()) return;
    const alreadyScheduled = todayPlans.some((plan) => plan.title === entry.nextStep?.trim()
      && plan.link?.type === 'research-project' && plan.link.id === projectId);
    if (alreadyScheduled) return;
    const now = new Date().toISOString();
    const plan: Plan = {
      id: createId(),
      title: entry.nextStep.trim(),
      date: today,
      category: 'research',
      link: { type: 'research-project', id: projectId } satisfies PlanLink,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    await repositories.plans.save(plan);
  }

  return (
    <main className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">项目 · 研究记录 · 下一步</p><h1>科研工作</h1><p className="page-subtitle">按项目整理研究过程、结果和后续方向。</p></div>
      </header>
      <div className="module-columns">
        <section className="surface project-panel">
          <div className="section-heading"><div><h2>科研项目</h2><p>{projects.filter((project) => project.status === 'active').length} 个进行中</p></div></div>
          <ProjectForm key={editingProject?.id ?? 'new-project'} initialProject={editingProject} onSaved={(project) => { setSelectedProjectId(project.id); setEditingProject(undefined); }} onCancel={() => setEditingProject(undefined)} />
          <ul className="topic-list">
            {projects.map((project) => (
              <li className={`topic-row${selectedProjectId === project.id ? ' selected' : ''}`} key={project.id}>
                <button className="topic-select" type="button" aria-label={`打开项目：${project.name}`} onClick={() => { setSelectedProjectId(project.id); setEditingEntry(undefined); }}>
                  <strong>{project.name}</strong><span>{project.nextMilestone || project.stage || (project.status === 'active' ? '进行中' : '已归档')}</span>
                </button>
                <div className="topic-actions">
                  <button className="icon-button" type="button" aria-label={`编辑项目：${project.name}`} onClick={() => setEditingProject(project)}>编辑</button>
                  <button className="icon-button" type="button" aria-label={`${project.status === 'active' ? '归档' : '恢复'}项目：${project.name}`} onClick={() => repositories.researchProjects.setStatus(project.id, project.status === 'active' ? 'archived' : 'active')}>{project.status === 'active' ? '归档' : '恢复'}</button>
                  <button className="icon-button danger" type="button" aria-label={`删除项目：${project.name}`} onClick={() => askDelete(project)}>删除</button>
                </div>
              </li>
            ))}
          </ul>
          {projects.length === 0 && <div className="empty-state compact"><strong>还没有科研项目</strong><span>添加项目后，可在项目下记录研究过程和结果。</span></div>}
        </section>

        <section className="surface research-entries-panel">
          <div className="section-heading"><div><h2>{selectedProject?.name ?? '未归属项目的研究记录'}</h2><p>{selectedProject?.goal || selectedProject?.stage || '研究过程与结果'}</p></div></div>
          <ResearchEntryForm key={editingEntry?.id ?? selectedProjectId ?? 'unassigned'} project={selectedProject} initialEntry={editingEntry} onSaved={() => setEditingEntry(undefined)} onCancel={editingEntry ? () => setEditingEntry(undefined) : undefined} />
          {entries.length === 0 ? <div className="empty-state compact"><strong>{selectedProject ? '这个项目还没有研究记录' : '还没有未归属的研究记录'}</strong><span>记录观察、过程、结果和下一步。</span></div> : (
            <ul className="research-entry-list">
              {entries.map((entry) => {
                const linkedProjectId = entry.projectId ?? selectedProjectId;
                const scheduled = !!linkedProjectId && todayPlans.some((plan) => plan.title === entry.nextStep?.trim()
                  && plan.link?.type === 'research-project' && plan.link.id === linkedProjectId);
                return (
                  <li className="research-entry" key={entry.id}>
                    <div className="note-date">{entry.date}</div>
                    <div className="research-entry-body">
                      <strong>{entry.title}</strong>
                      <span>{entry.projectNameSnapshot || selectedProject?.name || '未归属项目'}</span>
                      {entry.process && <p><b>过程与观察</b> {entry.process}</p>}
                      {entry.result && <p><b>结果</b> {entry.result}</p>}
                      {entry.nextStep && <p><b>下一步</b> {entry.nextStep}</p>}
                    </div>
                    <div className="record-actions research-entry-actions">
                      {entry.nextStep && linkedProjectId && (scheduled
                        ? <span className="scheduled-label">已加入今日计划</span>
                        : <button className="button quiet" type="button" aria-label={`加入今日计划：${entry.nextStep}`} onClick={() => scheduleNextStep(entry)}>加入今日计划</button>)}
                      <button className="icon-button" type="button" aria-label={`编辑研究记录：${entry.title}`} onClick={() => setEditingEntry(entry)}>编辑</button>
                      <button className="icon-button danger" type="button" aria-label={`删除研究记录：${entry.title}`} onClick={() => repositories.researchEntries.delete(entry.id)}>删除</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
      {deleteTarget && <ConfirmDialog
        title="删除科研项目"
        description={`“${deleteTarget.project.name}”有 ${deleteTarget.entryCount} 条研究记录和 ${deleteTarget.planCount} 项关联计划。研究记录会保留并解除项目关联，关联计划会保留但移除项目关联。继续删除吗？`}
        confirmLabel="确认删除项目"
        onCancel={() => setDeleteTarget(undefined)}
        onConfirm={confirmDeleteProject}
      />}
    </main>
  );
}

function ProjectForm({ initialProject, onSaved, onCancel }: {
  initialProject?: ResearchProject;
  onSaved: (project: ResearchProject) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialProject?.name ?? '');
  const [goal, setGoal] = useState(initialProject?.goal ?? '');
  const [stage, setStage] = useState(initialProject?.stage ?? '');
  const [nextMilestone, setNextMilestone] = useState(initialProject?.nextMilestone ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(initialProject?.name ?? ''); setGoal(initialProject?.goal ?? '');
    setStage(initialProject?.stage ?? ''); setNextMilestone(initialProject?.nextMilestone ?? ''); setError('');
  }, [initialProject]);

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) { setError('请填写科研项目名称'); return; }
    const now = new Date().toISOString();
    const project: ResearchProject = {
      id: initialProject?.id ?? createId(), name: cleanName, goal: goal.trim() || undefined,
      status: initialProject?.status ?? 'active', stage: stage.trim() || undefined,
      nextMilestone: nextMilestone.trim() || undefined,
      createdAt: initialProject?.createdAt ?? now, updatedAt: now,
    };
    await repositories.researchProjects.save(project);
    setError('');
    if (!initialProject) { setName(''); setGoal(''); setStage(''); setNextMilestone(''); }
    onSaved(project);
  }

  return (
    <form className="entry-form project-form" aria-label={initialProject ? '编辑科研项目' : '新建科研项目'} onSubmit={saveProject} noValidate>
      <label className="form-field"><span>科研项目名称</span><input value={name} onChange={(event) => { setName(event.target.value); setError(''); }} autoComplete="off" /></label>
      <label className="form-field"><span>研究目标</span><textarea rows={2} value={goal} onChange={(event) => setGoal(event.target.value)} /></label>
      <div className="form-row">
        <label className="form-field"><span>研究阶段</span><input value={stage} onChange={(event) => setStage(event.target.value)} /></label>
        <label className="form-field"><span>下一里程碑</span><input value={nextMilestone} onChange={(event) => setNextMilestone(event.target.value)} /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit">{initialProject ? '保存修改' : '添加科研项目'}</button>
        {initialProject && <button className="button quiet" type="button" onClick={onCancel}>取消</button>}
      </div>
    </form>
  );
}

function ResearchEntryForm({ project, initialEntry, onSaved, onCancel }: {
  project?: ResearchProject;
  initialEntry?: ResearchEntry;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initialEntry?.title ?? '');
  const [date, setDate] = useState(initialEntry?.date ?? formatLocalDate(new Date()));
  const [process, setProcess] = useState(initialEntry?.process ?? '');
  const [result, setResult] = useState(initialEntry?.result ?? '');
  const [nextStep, setNextStep] = useState(initialEntry?.nextStep ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    setTitle(initialEntry?.title ?? ''); setDate(initialEntry?.date ?? formatLocalDate(new Date()));
    setProcess(initialEntry?.process ?? ''); setResult(initialEntry?.result ?? '');
    setNextStep(initialEntry?.nextStep ?? ''); setError('');
  }, [initialEntry, project?.id]);

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) { setError('请填写研究记录标题'); return; }
    if (!date) { setError('请选择研究日期'); return; }
    const now = new Date().toISOString();
    await repositories.researchEntries.save({
      id: initialEntry?.id ?? createId(), title: cleanTitle, projectId: project?.id ?? initialEntry?.projectId,
      projectNameSnapshot: project?.name ?? initialEntry?.projectNameSnapshot ?? '', date,
      process: process.trim() || undefined, result: result.trim() || undefined, nextStep: nextStep.trim() || undefined,
      createdAt: initialEntry?.createdAt ?? now, updatedAt: now,
    });
    setError('');
    if (!initialEntry) { setTitle(''); setProcess(''); setResult(''); setNextStep(''); }
    onSaved();
  }

  return (
    <form className="entry-form research-form" aria-label={initialEntry ? '编辑研究记录' : '新建研究记录'} onSubmit={saveEntry} noValidate>
      <div className="form-row">
        <label className="form-field"><span>研究记录标题</span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} autoComplete="off" /></label>
        <label className="form-field"><span>研究日期</span><input type="date" aria-label="研究日期" value={date} onChange={(event) => { setDate(event.target.value); setError(''); }} /></label>
      </div>
      <label className="form-field"><span>过程与观察</span><textarea rows={2} value={process} onChange={(event) => setProcess(event.target.value)} /></label>
      <div className="form-row">
        <label className="form-field"><span>研究结果</span><textarea rows={2} value={result} onChange={(event) => setResult(event.target.value)} /></label>
        <label className="form-field"><span>下一步</span><textarea rows={2} value={nextStep} onChange={(event) => setNextStep(event.target.value)} /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit">{initialEntry ? '保存修改' : '添加研究记录'}</button>
        {onCancel && <button className="button quiet" type="button" onClick={onCancel}>取消</button>}
      </div>
    </form>
  );
}
