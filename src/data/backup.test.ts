import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDatabase, appDb } from './database';
import { exportBackup, parseBackup, restoreBackup, validateBackup, BackupValidationError } from './backup';

beforeEach(async () => {
  await appDb.open();
  await Promise.all(appDb.tables.map((table) => table.clear()));
});

describe('local JSON backup', () => {
  it('round-trips plan date ranges and rejects an inverted range', async () => {
    await appDb.plans.put({
      id: 'long-plan', title: '跨月计划', date: '2026-12-01', startDate: '2026-12-01', endDate: '2027-01-15',
      category: 'general', completed: false, createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const backup = await exportBackup(appDb);
    expect(parseBackup(JSON.stringify(backup)).data.plans[0]).toMatchObject({ startDate: '2026-12-01', endDate: '2027-01-15' });
    await restoreBackup(appDb, backup);
    expect(await appDb.plans.get('long-plan')).toMatchObject({ startDate: '2026-12-01', endDate: '2027-01-15' });

    const invalid = structuredClone(backup);
    invalid.data.plans[0].endDate = '2026-11-30';
    expect(() => validateBackup(invalid)).toThrow(/endDate/);
  });

  it('exports every table with the version, timestamp, Chinese text, and relationships', async () => {
    await appDb.plans.put({ id: 'p', title: '今天完成记录', date: '2026-12-07', category: 'learning', link: { type: 'learning-topic', id: 't' }, completed: false, createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    await appDb.learningTopics.put({ id: 't', name: '本地模型', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    await appDb.memos.put({ id: 'm', content: '保留中文备忘', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    const backup = await exportBackup(appDb, new Date('2026-12-07T09:30:00.000Z'));
    expect(backup).toMatchObject({ format: 'work-life-app-backup', schemaVersion: 1, exportedAt: '2026-12-07T09:30:00.000Z' });
    expect(Object.keys(backup.data).sort()).toEqual(['learningNotes', 'learningTopics', 'memos', 'plans', 'researchEntries', 'researchProjects', 'workoutPlans', 'workoutSessions'].sort());
    expect(backup.data.plans).toEqual([expect.objectContaining({ title: '今天完成记录', link: { type: 'learning-topic', id: 't' } })]);
    expect(backup.data.memos).toEqual([expect.objectContaining({ content: '保留中文备忘' })]);
  });

  it('rejects malformed, unsupported, incomplete, mistyped, and dangling-link backups', async () => {
    expect(() => parseBackup('{')).toThrow(BackupValidationError);
    const valid = await exportBackup(appDb);
    expect(() => validateBackup({ ...valid, schemaVersion: 99 })).toThrow(/版本/);
    expect(() => validateBackup({ ...valid, data: { ...valid.data, memos: undefined } })).toThrow(/memos/);
    expect(() => validateBackup({ ...valid, data: { ...valid.data, memos: [{ id: 'm', content: 3 }] } })).toThrow(/memos/);
    const dangling = structuredClone(valid);
    dangling.data.plans.push({ id: 'dangling', title: '未知关联', date: '2026-12-07', category: 'research', link: { type: 'research-project', id: 'missing' }, completed: false, createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    expect(() => validateBackup(dangling)).toThrow(/关联/);
  });

  it('restores a validated snapshot atomically and leaves existing data unchanged for invalid input', async () => {
    await appDb.memos.put({ id: 'existing', content: '现有内容', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    const source = new AppDatabase('backup-source');
    await source.open();
    await source.learningTopics.put({ id: 'source-topic', name: '备份主题', status: 'active', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    await source.learningNotes.put({ id: 'source-note', title: '来源笔记', topicId: 'source-topic', topicNameSnapshot: '备份主题', date: '2026-12-07', content: '备份内容', reviewStatus: 'needed', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    const backup = await exportBackup(source);
    const invalid = { ...backup, data: { ...backup.data, memos: [{ id: 'bad', content: null }] } };
    await expect(restoreBackup(appDb, invalid)).rejects.toThrow(BackupValidationError);
    expect(await appDb.memos.toArray()).toEqual([expect.objectContaining({ id: 'existing', content: '现有内容' })]);

    await restoreBackup(appDb, backup);
    expect(await appDb.memos.count()).toBe(0);
    expect(await appDb.learningNotes.get('source-note')).toMatchObject({ title: '来源笔记', topicId: 'source-topic' });
    await source.delete();
  });

  it('does not partially replace records when a restore transaction fails', async () => {
    await appDb.memos.put({ id: 'keep', content: '必须保留', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' });
    const backup = await exportBackup(appDb);
    backup.data.memos = [{ id: 'replacement', content: '尝试替换', createdAt: '2026-12-07T08:00:00.000Z', updatedAt: '2026-12-07T08:00:00.000Z' }];
    const originalTable = appDb.table.bind(appDb);
    const failingWrite = vi.spyOn(appDb, 'table').mockImplementation((name: string) => {
      if (name === 'memos') throw new Error('simulated transactional write failure');
      return originalTable(name);
    });
    await expect(restoreBackup(appDb, backup)).rejects.toThrow();
    failingWrite.mockRestore();
    expect(await appDb.memos.toArray()).toEqual([expect.objectContaining({ id: 'keep', content: '必须保留' })]);
  });
});
