import 'fake-indexeddb/auto';
import type Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';

type TableName =
  | 'plans'
  | 'memos'
  | 'learningTopics'
  | 'learningNotes'
  | 'researchProjects'
  | 'researchEntries'
  | 'workoutPlans'
  | 'workoutSessions';

type TestEntity = { id: string; updatedAt: string; [key: string]: unknown };
type TestRepository = {
  list: () => Promise<TestEntity[]>;
  get: (id: string) => Promise<TestEntity | undefined>;
  save: (entity: TestEntity) => Promise<void>;
  delete: (id: string) => Promise<void>;
};
type RepositoryModule = { createRepositories: (db?: Dexie) => Record<TableName, TestRepository> };
type DatabaseModule = { AppDatabase: new (name?: string) => Dexie };

const databaseModules = import.meta.glob<DatabaseModule>('./database.ts');
const repositoryModules = import.meta.glob<RepositoryModule>('./repositories.ts');

const samples: Array<[TableName, TestEntity]> = [
  ['plans', { id: 'plan-1', title: '整理科研数据', date: '2026-12-07', completed: false, updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['memos', { id: 'memo-1', content: '给导师发邮件', createdAt: '2026-12-07T09:00:00.000Z', updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['learningTopics', { id: 'topic-1', name: '大语言模型', status: 'active', createdAt: '2026-12-07T09:00:00.000Z', updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['learningNotes', { id: 'note-1', title: 'Transformer 笔记', content: '注意力机制', date: '2026-12-07', reviewStatus: 'needed', updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['researchProjects', { id: 'project-1', name: '课题 A', status: 'active', createdAt: '2026-12-07T09:00:00.000Z', updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['researchEntries', { id: 'entry-1', title: '实验观察', date: '2026-12-07', process: '完成初步测量', updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['workoutPlans', { id: 'workout-plan-1', name: '下肢力量', exercises: [], createdAt: '2026-12-07T09:00:00.000Z', updatedAt: '2026-12-07T09:00:00.000Z' }],
  ['workoutSessions', { id: 'session-1', date: '2026-12-07', exercises: [], updatedAt: '2026-12-07T09:00:00.000Z' }],
];

const databaseLoader = databaseModules['./database.ts'];
const repositoryLoader = repositoryModules['./repositories.ts'];
let testDatabase: Dexie | undefined;
let testDatabaseId = 0;

async function loadContext() {
  expect(databaseLoader, 'IndexedDB schema has not been implemented yet').toBeDefined();
  expect(repositoryLoader, 'typed repositories have not been implemented yet').toBeDefined();
  if (!databaseLoader || !repositoryLoader) return null;
  const [database, repositories] = await Promise.all([databaseLoader(), repositoryLoader()]);
  testDatabase = new database.AppDatabase(`personal-work-life-test-${++testDatabaseId}`);
  return { repositories: repositories.createRepositories(testDatabase) };
}

afterEach(async () => {
  if (!testDatabase) return;
  testDatabase.close();
  await testDatabase.delete();
  testDatabase = undefined;
});

describe('IndexedDB repositories', () => {
  it('creates, reads, updates, lists, and deletes all eight entity types', async () => {
    const context = await loadContext();
    if (!context) return;

    for (const [table, entity] of samples) {
      const repository = context.repositories[table];
      await repository.save(entity);
      expect(await repository.get(entity.id)).toEqual(entity);
      expect(await repository.list()).toContainEqual(entity);

      const updated = { ...entity, updatedAt: '2026-12-07T10:00:00.000Z' };
      await repository.save(updated);
      expect(await repository.get(entity.id)).toEqual(updated);

      await repository.delete(entity.id);
      expect(await repository.get(entity.id)).toBeUndefined();
    }
  });
});
