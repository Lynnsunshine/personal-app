import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appDb } from '../../data/database';
import { exportBackup } from '../../data/backup';
import { DataManagementDialog } from './DataManagementDialog';

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('data management dialog', () => {
  it('exports a downloadable JSON file', async () => {
    const user = userEvent.setup();
    await appDb.memos.put({ id: 'm', content: '备份内容', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    const urlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup-test');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<DataManagementDialog />);
    await user.click(screen.getByRole('button', { name: '数据管理' }));
    await user.click(screen.getByRole('button', { name: '导出备份' }));
    expect(await screen.findByText('备份文件已生成')).toBeVisible();
    expect(urlSpy).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    revokeSpy.mockRestore(); urlSpy.mockRestore(); clickSpy.mockRestore();
  });

  it('requires confirmation before replacing data and restores selected JSON backup', async () => {
    const user = userEvent.setup();
    await appDb.memos.put({ id: 'old', content: '当前数据', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    const backup = await exportBackup(appDb);
    backup.data.memos = [{ id: 'new', content: '恢复的数据', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' }];
    render(<DataManagementDialog />);
    await user.click(screen.getByRole('button', { name: '数据管理' }));
    await user.upload(screen.getByLabelText('选择备份文件'), new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('恢复将替换当前所有数据');
    expect(await appDb.memos.toArray()).toEqual([expect.objectContaining({ id: 'old', content: '当前数据' })]);
    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(await appDb.memos.toArray()).toEqual([expect.objectContaining({ id: 'old', content: '当前数据' })]);

    await user.upload(screen.getByLabelText('选择备份文件'), new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' }));
    await user.click(await screen.findByRole('button', { name: '确认恢复备份' }));
    await waitFor(async () => expect(await appDb.memos.toArray()).toEqual([expect.objectContaining({ id: 'new', content: '恢复的数据' })]));
    expect(screen.getByRole('status')).toHaveTextContent('备份已恢复');
  });

  it('shows an invalid-file error and preserves current records', async () => {
    const user = userEvent.setup();
    await appDb.memos.put({ id: 'safe', content: '不要更改', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    render(<DataManagementDialog />);
    await user.click(screen.getByRole('button', { name: '数据管理' }));
    await user.upload(screen.getByLabelText('选择备份文件'), new File(['{invalid'], 'bad.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('无法读取备份文件');
    expect(await appDb.memos.toArray()).toEqual([expect.objectContaining({ id: 'safe', content: '不要更改' })]);
  });
});
