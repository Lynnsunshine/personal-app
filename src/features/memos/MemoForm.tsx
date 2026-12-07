import { useEffect, useState, type FormEvent } from 'react';
import { createId } from '../../domain/id';
import type { Memo } from '../../domain/models';
import { repositories } from '../../data/repositories';

type MemoFormProps = { initialMemo?: Memo; onSaved?: () => void; onCancel?: () => void };

export function MemoForm({ initialMemo, onSaved, onCancel }: MemoFormProps) {
  const [content, setContent] = useState(initialMemo?.content ?? '');
  const [displayTime, setDisplayTime] = useState(initialMemo?.displayTime ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    setContent(initialMemo?.content ?? '');
    setDisplayTime(initialMemo?.displayTime ?? '');
    setError('');
  }, [initialMemo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanContent = content.trim();
    if (!cleanContent) {
      setError('请填写备忘内容');
      return;
    }
    const now = new Date().toISOString();
    await repositories.memos.save({
      id: initialMemo?.id ?? createId(),
      content: cleanContent,
      displayTime: displayTime || undefined,
      createdAt: initialMemo?.createdAt ?? now,
      updatedAt: now,
    });
    setError('');
    if (!initialMemo) {
      setContent('');
      setDisplayTime('');
    }
    onSaved?.();
  }

  return (
    <form className="entry-form memo-form" onSubmit={handleSubmit} noValidate aria-label={initialMemo ? '编辑备忘' : '新建备忘'}>
      <label className="form-field">
        <span>备忘内容</span>
        <textarea value={content} onChange={(event) => { setContent(event.target.value); setError(''); }} rows={2} autoComplete="off" />
      </label>
      <div className="memo-form-footer">
        <label className="form-field time-field"><span>备忘时间</span><input aria-label="备忘时间" type="time" value={displayTime} onChange={(event) => setDisplayTime(event.target.value)} /></label>
        <div className="form-actions">
          <button className="button primary" type="submit">{initialMemo ? '保存修改' : '添加备忘'}</button>
          {onCancel && <button className="button quiet" type="button" onClick={onCancel}>取消</button>}
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
