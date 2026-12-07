import { useState, type ChangeEvent } from 'react';
import { appDb } from '../../data/database';
import { exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup';
import { ConfirmDialog } from '../../components/ConfirmDialog';

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('无法读取文件内容'));
    reader.onerror = () => reject(new Error('无法读取所选文件'));
    reader.readAsText(file, 'UTF-8');
  });
}

export function DataManagementDialog() {
  const [open, setOpen] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BackupFile>();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function handleExport() {
    try {
      const backup = await exportBackup(appDb);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `日常工作台-备份-${backup.exportedAt.slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setError(''); setStatus('备份文件已生成');
    } catch (reason) { setError(reason instanceof Error ? reason.message : '导出备份失败'); }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setStatus(''); setError('');
    try { setPendingBackup(parseBackup(await readFile(file))); }
    catch (reason) { setPendingBackup(undefined); setError(reason instanceof Error ? reason.message : '备份文件无效'); }
  }

  async function confirmRestore() {
    if (!pendingBackup) return;
    try {
      await restoreBackup(appDb, pendingBackup);
      setPendingBackup(undefined); setError(''); setStatus('备份已恢复');
    } catch (reason) { setError(reason instanceof Error ? reason.message : '恢复备份失败'); }
  }

  return <>
    <button className="button quiet data-management-trigger" type="button" onClick={() => { setOpen(true); setError(''); setStatus(''); }}>数据管理</button>
    {open && <div className="dialog-backdrop"><section className="surface dialog-card data-management-dialog" role="dialog" aria-modal="true" aria-labelledby="data-management-title">
      <header className="section-heading"><div><p className="eyebrow">当前浏览器本地数据</p><h2 id="data-management-title">数据管理</h2></div><button className="icon-button" type="button" aria-label="关闭数据管理" onClick={() => setOpen(false)}>关闭</button></header>
      <p className="page-subtitle">备份为 UTF-8 JSON 文件。恢复备份会替换当前所有模块数据。</p>
      <div className="form-actions data-management-actions"><button className="button primary" type="button" onClick={handleExport}>导出备份</button><label className="button quiet file-picker">选择备份文件<input aria-label="选择备份文件" type="file" accept=".json,application/json" onChange={handleFile} /></label></div>
      {status && <p className="form-success" role="status">{status}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="data-management-note">请将导出的 JSON 文件保存在本机安全位置。浏览器站点数据被清除后，IndexedDB 中的主数据也会被删除。</p>
    </section></div>}
    {pendingBackup && <ConfirmDialog title="确认恢复备份？" description="恢复将替换当前所有数据。确认前会先完整校验备份文件。" confirmLabel="确认恢复备份" onConfirm={confirmRestore} onCancel={() => setPendingBackup(undefined)} />}
  </>;
}
