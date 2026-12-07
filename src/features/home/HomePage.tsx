import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { PlanForm } from '../plans/PlanForm';
import { MemoForm } from '../memos/MemoForm';
import { repositories } from '../../data/repositories';
import { formatLocalDate } from '../../domain/dates';
import { getHomeSummary } from './homeSummary';
import type { HomeSummary } from './homeSummary';

const emptySummary: HomeSummary = {
  todayPlans: [], memos: [], learningSummary: { reviewCount: 0 }, researchSummary: {},
  fitnessSummary: { weeklySessionCount: 0 },
};
const categoryLabels = { general: '一般', learning: 'AI 学习', research: '科研工作', fitness: '健身计划' };

export function HomePage() {
  const today = formatLocalDate(new Date());
  const summary = useLiveQuery(() => getHomeSummary(repositories, today), [today], emptySummary);
  const { learningSummary, researchSummary, fitnessSummary } = summary;
  return <main className="page-content home-page">
    <header className="page-header home-header"><div><p className="eyebrow">个人工作与生活</p><h1>首页总览</h1><p className="page-subtitle">今天 · {today}</p></div><Link className="button primary" to="/today">查看今日计划</Link></header>
    <div className="home-grid">
      <section className="surface home-today"><div className="section-heading"><div><h2>今日计划</h2><p>{summary.todayPlans.filter((plan) => !plan.completed).length} 项待完成</p></div><Link to="/today">全部计划 →</Link></div>
        <PlanForm selectedDate={today} />
        {summary.todayPlans.length === 0 ? <div className="empty-state compact"><strong>还没有今日计划</strong><span>在上方添加今天要完成的行动。</span></div> : <ul className="home-plan-list">{summary.todayPlans.map((plan) => <li className={plan.completed ? 'is-complete' : ''} key={plan.id}><label><input aria-label={`完成：${plan.title}`} type="checkbox" checked={plan.completed} onChange={(event) => repositories.plans.setCompleted(plan.id, event.target.checked)} /><span>{plan.title}</span></label><small>{plan.time || '未设时间'} · {categoryLabels[plan.category]}</small>{((plan.startDate && plan.startDate !== today) || (plan.endDate && plan.endDate !== today)) && <small className="plan-range-label">{plan.startDate ?? plan.date} 至 {plan.endDate ?? plan.startDate ?? plan.date}</small>}</li>)}</ul>}
      </section>
      <section className="surface home-memos"><div className="section-heading"><div><h2>快速备忘</h2><p>手动添加的内容</p></div></div><MemoForm />
        {summary.memos.length === 0 ? <div className="empty-state compact"><strong>还没有快速备忘</strong><span>记下稍后要处理的想法或提醒。</span></div> : <ul className="home-memo-list">{summary.memos.map((memo) => <li key={memo.id}><span>{memo.displayTime || '无时间'}</span><p>{memo.content}</p></li>)}</ul>}
      </section>
      <section className="home-module-cards" aria-label="模块近况">
        <Link className="surface module-summary learning-summary" to="/learning"><span className="summary-label">AI 学习</span><strong>{learningSummary.topic?.name ?? '还没有学习主题'}</strong><span>{learningSummary.recentNote ? `最近记录：${learningSummary.recentNote.title}` : '创建主题并记录学习笔记'}</span><span>{learningSummary.reviewCount} 篇待复习</span></Link>
        <Link className="surface module-summary research-summary" to="/research"><span className="summary-label">科研工作</span><strong>{researchSummary.project?.name ?? '还没有进行中的科研项目'}</strong><span>{researchSummary.project?.nextMilestone || researchSummary.project?.stage || '添加项目和研究进展'}</span><span>{researchSummary.recentEntry ? `最近记录：${researchSummary.recentEntry.title}` : '记录研究过程和结果'}</span></Link>
        <Link className="surface module-summary fitness-summary" to="/fitness"><span className="summary-label">健身计划</span><strong>本周训练：{fitnessSummary.weeklySessionCount} 次</strong><span>{fitnessSummary.todayPlan ? `今日安排：${fitnessSummary.todayPlan.title}` : fitnessSummary.todayWorkout ? `训练计划：${fitnessSummary.todayWorkout.name}` : '还没有训练记录'}</span><span>{fitnessSummary.recentSession ? `最近训练：${fitnessSummary.recentSession.planNameSnapshot || fitnessSummary.recentSession.date}` : '记录训练后查看历史'}</span></Link>
      </section>
    </div>
  </main>;
}
