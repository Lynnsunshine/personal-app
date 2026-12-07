import type { Table } from 'dexie';
import { appDb, type AppDatabase } from './database';
import type { Entity } from '../domain/models';

export interface EntityRepository<T extends Entity> {
  list(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  save(entity: T): Promise<void>;
  delete(id: string): Promise<void>;
}

function createEntityRepository<T extends Entity>(table: Table<T, string>): EntityRepository<T> {
  return {
    list: () => table.toArray(),
    get: (id) => table.get(id),
    save: async (entity) => { await table.put(entity); },
    delete: async (id) => { await table.delete(id); },
  };
}

export function createRepositories(db: AppDatabase = appDb) {
  const plans = createEntityRepository(db.plans);
  const memos = createEntityRepository(db.memos);
  const learningTopics = createEntityRepository(db.learningTopics);
  const learningNotes = createEntityRepository(db.learningNotes);
  const researchProjects = createEntityRepository(db.researchProjects);
  const researchEntries = createEntityRepository(db.researchEntries);
  const workoutPlans = createEntityRepository(db.workoutPlans);
  const workoutSessions = createEntityRepository(db.workoutSessions);
  return {
    plans: {
      ...plans,
      listByDate: async (date: string) => {
        const rows = await db.plans.toArray();
        return rows.filter((plan) => {
          const start = plan.startDate ?? plan.date;
          const end = plan.endDate ?? plan.startDate ?? plan.date;
          return start <= date && date <= end;
        }).sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99') || a.createdAt.localeCompare(b.createdAt));
      },
      setCompleted: async (id: string, completed: boolean) => {
        const plan = await db.plans.get(id);
        if (plan) await db.plans.put({ ...plan, completed, updatedAt: new Date().toISOString() });
      },
    },
    memos: {
      ...memos,
      list: async () => (await db.memos.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    },
    learningTopics: {
      ...learningTopics,
      listActive: async () => (await db.learningTopics.where('status').equals('active').toArray()).sort((a, b) => a.name.localeCompare(b.name)),
      setStatus: async (id: string, status: 'active' | 'archived') => {
        const topic = await db.learningTopics.get(id);
        if (topic) await db.learningTopics.put({ ...topic, status, updatedAt: new Date().toISOString() });
      },
      delete: async (id: string) => db.transaction('rw', db.learningTopics, db.learningNotes, db.plans, async () => {
        const topic = await db.learningTopics.get(id);
        if (!topic) return;
        const now = new Date().toISOString();
        const notes = await db.learningNotes.where('topicId').equals(id).toArray();
        for (const note of notes) {
          const detached = { ...note, topicNameSnapshot: note.topicNameSnapshot || topic.name, updatedAt: now };
          delete detached.topicId;
          await db.learningNotes.put(detached);
        }
        const plansWithLinks = await db.plans.toArray();
        for (const plan of plansWithLinks.filter((item) => item.link?.type === 'learning-topic' && item.link.id === id)) {
          const detached = { ...plan, updatedAt: now };
          delete detached.link;
          await db.plans.put(detached);
        }
        await db.learningTopics.delete(id);
      }),
    },
    learningNotes: {
      ...learningNotes,
      listByTopic: async (topicId: string) => (await db.learningNotes.where('topicId').equals(topicId).toArray()).sort((a, b) => b.date.localeCompare(a.date)),
      listUnassigned: async () => (await db.learningNotes.toArray()).filter((note) => !note.topicId).sort((a, b) => b.date.localeCompare(a.date)),
      listNeedingReview: async () => db.learningNotes.where('reviewStatus').equals('needed').toArray(),
      setReviewStatus: async (id: string, reviewStatus: 'needed' | 'done') => {
        const note = await db.learningNotes.get(id);
        if (note) await db.learningNotes.put({ ...note, reviewStatus, updatedAt: new Date().toISOString() });
      },
    },
    researchProjects: {
      ...researchProjects,
      listActive: async () => (await db.researchProjects.where('status').equals('active').toArray()).sort((a, b) => a.name.localeCompare(b.name)),
      setStatus: async (id: string, status: 'active' | 'archived') => {
        const project = await db.researchProjects.get(id);
        if (project) await db.researchProjects.put({ ...project, status, updatedAt: new Date().toISOString() });
      },
      delete: async (id: string) => db.transaction('rw', db.researchProjects, db.researchEntries, db.plans, async () => {
        const project = await db.researchProjects.get(id);
        if (!project) return;
        const now = new Date().toISOString();
        const entries = await db.researchEntries.where('projectId').equals(id).toArray();
        for (const entry of entries) {
          const detached = { ...entry, projectNameSnapshot: entry.projectNameSnapshot || project.name, updatedAt: now };
          delete detached.projectId;
          await db.researchEntries.put(detached);
        }
        const plansWithLinks = await db.plans.toArray();
        for (const plan of plansWithLinks.filter((item) => item.link?.type === 'research-project' && item.link.id === id)) {
          const detached = { ...plan, updatedAt: now };
          delete detached.link;
          await db.plans.put(detached);
        }
        await db.researchProjects.delete(id);
      }),
    },
    researchEntries: {
      ...researchEntries,
      listByProject: async (projectId: string) => (await db.researchEntries.where('projectId').equals(projectId).toArray()).sort((a, b) => b.date.localeCompare(a.date)),
      listUnassigned: async () => (await db.researchEntries.toArray()).filter((entry) => !entry.projectId).sort((a, b) => b.date.localeCompare(a.date)),
      listRecent: async (limit: number) => (await db.researchEntries.orderBy('date').reverse().limit(limit).toArray()),
    },
    workoutPlans: {
      ...workoutPlans,
      delete: async (id: string) => db.transaction('rw', db.workoutPlans, db.workoutSessions, db.plans, async () => {
        const plan = await db.workoutPlans.get(id);
        if (!plan) return;
        const now = new Date().toISOString();
        const sessions = await db.workoutSessions.where('planId').equals(id).toArray();
        for (const session of sessions) {
          const detached = { ...session, planNameSnapshot: session.planNameSnapshot || plan.name, updatedAt: now };
          delete detached.planId;
          await db.workoutSessions.put(detached);
        }
        const allPlans = await db.plans.toArray();
        for (const linked of allPlans.filter((item) => item.link?.type === 'workout-plan' && item.link.id === id)) {
          const detached = { ...linked, updatedAt: now };
          delete detached.link;
          await db.plans.put(detached);
        }
        await db.workoutPlans.delete(id);
      }),
    },
    workoutSessions: {
      ...workoutSessions,
      listBetween: async (start: string, end: string) => (await db.workoutSessions.where('date').between(start, end, true, true).toArray()).sort((a, b) => b.date.localeCompare(a.date)),
      listRecent: async (limit: number) => await db.workoutSessions.orderBy('date').reverse().limit(limit).toArray(),
    },
  };
}

export const repositories = createRepositories();
