import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Memo } from '../../domain/models';
import { repositories } from '../../data/repositories';
import { MemoForm } from './MemoForm';

export function MemoList() {
  const memos = useLiveQuery(() => repositories.memos.list(), [], []);
  const [editing, setEditing] = useState<Memo>();

  return (
    <section className="surface memo-panel">
      <div className="section-heading"><div><h2>快速备忘</h2><p>只显示你手动添加的内容。</p></div></div>
      <MemoForm initialMemo={editing} onSaved={() => setEditing(undefined)} onCancel={editing ? () => setEditing(undefined) : undefined} />
      {memos.length === 0 ? <div className="empty-state compact"><strong>还没有备忘</strong><span>记下稍后要处理的想法或提醒。</span></div> : (
        <ul className="memo-list">
          {memos.map((memo) => (
            <li className="memo-item" key={memo.id}>
              <div className="memo-time-label">{memo.displayTime || '无时间'}</div>
              <p>{memo.content}</p>
              <div className="record-actions">
                <button className="icon-button" type="button" aria-label={`编辑备忘：${memo.content}`} onClick={() => setEditing(memo)}>编辑</button>
                <button className="icon-button danger" type="button" aria-label={`删除备忘：${memo.content}`} onClick={() => repositories.memos.delete(memo.id)}>删除</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
