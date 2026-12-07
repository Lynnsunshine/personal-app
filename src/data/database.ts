import Dexie, { type Table } from 'dexie';
import type {
  LearningNote,
  LearningTopic,
  Memo,
  Plan,
  ResearchEntry,
  ResearchProject,
  WorkoutPlan,
  WorkoutSession,
} from '../domain/models';

export const DATABASE_NAME = 'personal-work-life-app';

export class AppDatabase extends Dexie {
  plans!: Table<Plan, string>;
  memos!: Table<Memo, string>;
  learningTopics!: Table<LearningTopic, string>;
  learningNotes!: Table<LearningNote, string>;
  researchProjects!: Table<ResearchProject, string>;
  researchEntries!: Table<ResearchEntry, string>;
  workoutPlans!: Table<WorkoutPlan, string>;
  workoutSessions!: Table<WorkoutSession, string>;

  constructor(name = DATABASE_NAME) {
    super(name);
    this.version(1).stores({
      plans: 'id, date, completed, category, updatedAt',
      memos: 'id, createdAt, updatedAt',
      learningTopics: 'id, name, status, updatedAt',
      learningNotes: 'id, topicId, date, reviewStatus, updatedAt',
      researchProjects: 'id, name, status, updatedAt',
      researchEntries: 'id, projectId, date, updatedAt',
      workoutPlans: 'id, name, *weeklyDays, updatedAt',
      workoutSessions: 'id, date, planId, updatedAt',
    });
  }
}

export const appDb = new AppDatabase();
