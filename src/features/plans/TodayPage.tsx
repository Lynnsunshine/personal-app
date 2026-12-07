import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { formatLocalDate } from '../../domain/dates';
import { repositories } from '../../data/repositories';
import { PlanForm } from './PlanForm';
import { PlanList } from './PlanList';

function shiftDate(value: string, amount: number): string {
  const [year, month, day] = value.split('-').map(Number);
  const shifted = new Date(year, month - 1, day + amount, 12);
  return formatLocalDate(shifted);
}

export function TodayPage() {
  const today = formatLocalDate(new Date());
  const [selectedDate, setSelectedDate] = useState(today);
  const plans = useLiveQuery(() => repositories.plans.listByDate(selectedDate), [selectedDate], []);
  const pending = plans.filter((plan) => !plan.completed).length;

  return (
    <main className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">安排与行动</p><h1>今日计划</h1><p className="page-subtitle">把今天的重点放在眼前，完成后随手勾选。</p></div>
      </header>
      <section className="date-toolbar surface" aria-label="计划日期导航">
        <div className="date-nav">
          <button className="icon-button" type="button" aria-label="前一天" onClick={() => setSelectedDate((date) => shiftDate(date, -1))}>‹</button>
          <label className="date-picker"><span>{selectedDate === today ? '今天' : '所选日期'}</span><input aria-label="计划日期" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value || today)} /></label>
          <button className="icon-button" type="button" aria-label="后一天" onClick={() => setSelectedDate((date) => shiftDate(date, 1))}>›</button>
          {selectedDate !== today && <button className="button quiet" type="button" onClick={() => setSelectedDate(today)}>回到今天</button>}
        </div>
        <div className="date-progress"><strong>{pending}</strong><span>项待完成</span></div>
      </section>
      <div className="content-column">
        <section className="surface">
          <div className="section-heading"><div><h2>添加计划</h2><p>可选择所属模块和关联内容。</p></div></div>
          <PlanForm selectedDate={selectedDate} />
        </section>
        <PlanList plans={plans} selectedDate={selectedDate} />
      </div>
    </main>
  );
}
