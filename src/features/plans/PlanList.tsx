import { useState } from 'react';
import type { Plan } from '../../domain/models';
import { repositories } from '../../data/repositories';
import { PlanForm } from './PlanForm';

const categoryLabels = { general: '一般', learning: 'AI 学习', research: '科研工作', fitness: '健身计划' };

export function PlanList({ plans, selectedDate }: { plans: Plan[]; selectedDate: string }) {
  const [editing, setEditing] = useState<Plan>();

  if (editing) {
    return <section className="surface">
      <div className="section-heading"><h2>编辑计划</h2></div>
      <PlanForm selectedDate={selectedDate} initialPlan={editing} onSaved={() => setEditing(undefined)} onCancel={() => setEditing(undefined)} />
    </section>;
  }

  return <section className="surface plan-list-panel">
    <div className="section-heading">
      <div><h2>计划清单</h2><p>{plans.filter((plan) => !plan.completed).length} 项待完成</p></div>
    </div>
    {plans.length === 0 ? <div className="empty-state"><span className="empty-icon">✓</span><strong>这一天还没有计划</strong><span>在上方添加一项要做的事。</span></div> : (
      <ul className="record-list">
        {plans.map((plan) => (
          <li className={`plan-item${plan.completed ? ' is-complete' : ''}`} key={plan.id}>
            <label className="plan-check">
              <input aria-label={`完成：${plan.title}`} type="checkbox" checked={plan.completed} onChange={(event) => repositories.plans.setCompleted(plan.id, event.target.checked)} />
              <span className="custom-check" />
            </label>
            <div className="record-main">
              <strong>{plan.title}</strong>
              <small>计划周期：{plan.startDate ?? plan.date} 至 {plan.endDate ?? plan.startDate ?? plan.date}</small>
              <span>{plan.time || '未设时间'} <span aria-hidden="true">·</span> {categoryLabels[plan.category]}</span>
              {plan.notes && <small>{plan.notes}</small>}
            </div>
            <div className="record-actions">
              <button className="icon-button" type="button" aria-label={`编辑计划：${plan.title}`} onClick={() => setEditing(plan)}>编辑</button>
              <button className="icon-button danger" type="button" aria-label={`删除计划：${plan.title}`} onClick={() => repositories.plans.delete(plan.id)}>删除</button>
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>;
}
