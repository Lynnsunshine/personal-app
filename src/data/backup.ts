import type { AppDatabase } from './database';
import type { LearningNote, LearningTopic, Memo, Plan, ResearchEntry, ResearchProject, WorkoutPlan, WorkoutSession } from '../domain/models';

export interface BackupFile {
  format: 'work-life-app-backup';
  schemaVersion: 1;
  exportedAt: string;
  data: {
    plans: Plan[]; memos: Memo[]; learningTopics: LearningTopic[]; learningNotes: LearningNote[];
    researchProjects: ResearchProject[]; researchEntries: ResearchEntry[]; workoutPlans: WorkoutPlan[]; workoutSessions: WorkoutSession[];
  };
}

export class BackupValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'BackupValidationError'; }
}

const tableNames = ['plans', 'memos', 'learningTopics', 'learningNotes', 'researchProjects', 'researchEntries', 'workoutPlans', 'workoutSessions'] as const;
type TableName = typeof tableNames[number];
type Row = Record<string, unknown>;
const isRecord = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);
function invalid(path: string): never { throw new BackupValidationError(`备份数据格式错误：${path}`); }
function requiredString(row: Row, key: string, path: string): void { if (typeof row[key] !== 'string' || (key === 'id' && !row[key])) invalid(`${path}.${key}`); }
function optionalString(row: Row, key: string, path: string): void { if (row[key] !== undefined && typeof row[key] !== 'string') invalid(`${path}.${key}`); }
function optionalDate(row: Row, key: string, path: string): void {
  if (row[key] === undefined) return;
  const value = row[key];
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid(`${path}.${key}`);
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) invalid(`${path}.${key}`);
}
function requiredNumber(row: Row, key: string, path: string, min = 0): void { if (typeof row[key] !== 'number' || !Number.isFinite(row[key]) || (row[key] as number) < min) invalid(`${path}.${key}`); }
function validateRow(table: TableName, value: unknown, index: number): Row {
  const path = `${table}[${index}]`;
  if (!isRecord(value)) invalid(path);
  const row = value;
  for (const key of ['id', 'createdAt', 'updatedAt']) requiredString(row, key, path);
  switch (table) {
    case 'plans':
      requiredString(row, 'title', path); requiredString(row, 'date', path); requiredString(row, 'category', path);
      optionalDate(row, 'startDate', path); optionalDate(row, 'endDate', path);
      if ((row.endDate as string | undefined ?? row.startDate as string | undefined ?? row.date as string) < (row.startDate as string | undefined ?? row.date as string)) invalid(`${path}.endDate`);
      if (!['general', 'learning', 'research', 'fitness'].includes(String(row.category))) invalid(`${path}.category`);
      if (typeof row.completed !== 'boolean') invalid(`${path}.completed`);
      optionalString(row, 'time', path); optionalString(row, 'notes', path);
      if (row.link !== undefined && row.link !== null) {
        if (!isRecord(row.link) || !['learning-topic', 'research-project', 'workout-plan'].includes(String(row.link.type)) || typeof row.link.id !== 'string') invalid(`${path}.link`);
      }
      break;
    case 'memos': requiredString(row, 'content', path); optionalString(row, 'displayTime', path); break;
    case 'learningTopics': requiredString(row, 'name', path); if (!['active', 'archived'].includes(String(row.status))) invalid(`${path}.status`); optionalString(row, 'goal', path); break;
    case 'learningNotes':
      requiredString(row, 'title', path); requiredString(row, 'topicNameSnapshot', path); requiredString(row, 'date', path); requiredString(row, 'content', path);
      optionalString(row, 'topicId', path); if (!['needed', 'done'].includes(String(row.reviewStatus))) invalid(`${path}.reviewStatus`); break;
    case 'researchProjects': requiredString(row, 'name', path); if (!['active', 'archived'].includes(String(row.status))) invalid(`${path}.status`); optionalString(row, 'goal', path); optionalString(row, 'stage', path); optionalString(row, 'nextMilestone', path); break;
    case 'researchEntries': requiredString(row, 'title', path); requiredString(row, 'projectNameSnapshot', path); requiredString(row, 'date', path); optionalString(row, 'projectId', path); optionalString(row, 'process', path); optionalString(row, 'result', path); optionalString(row, 'nextStep', path); break;
    case 'workoutPlans':
      requiredString(row, 'name', path); if (!Array.isArray(row.exercises)) invalid(`${path}.exercises`);
      if (row.weeklyDays !== undefined && (!Array.isArray(row.weeklyDays) || !row.weeklyDays.every((day) => Number.isInteger(day) && (day as number) >= 0 && (day as number) <= 6))) invalid(`${path}.weeklyDays`);
      row.exercises.forEach((exercise, exerciseIndex) => {
        const exercisePath = `${path}.exercises[${exerciseIndex}]`;
        if (!isRecord(exercise)) invalid(exercisePath);
        requiredString(exercise, 'id', exercisePath); requiredString(exercise, 'name', exercisePath);
        requiredNumber(exercise, 'targetSets', exercisePath, 1); requiredNumber(exercise, 'targetReps', exercisePath, 1);
        if (exercise.targetWeight !== undefined) requiredNumber(exercise, 'targetWeight', exercisePath);
      }); break;
    case 'workoutSessions':
      requiredString(row, 'date', path); requiredString(row, 'planNameSnapshot', path); optionalString(row, 'planId', path);
      if (!Array.isArray(row.exercises)) invalid(`${path}.exercises`);
      row.exercises.forEach((exercise, exerciseIndex) => {
        const exercisePath = `${path}.exercises[${exerciseIndex}]`;
        if (!isRecord(exercise)) invalid(exercisePath);
        requiredString(exercise, 'id', exercisePath); requiredString(exercise, 'name', exercisePath);
        if (!Array.isArray(exercise.sets)) invalid(`${exercisePath}.sets`);
        exercise.sets.forEach((set, setIndex) => {
          const setPath = `${exercisePath}.sets[${setIndex}]`;
          if (!isRecord(set)) invalid(setPath);
          requiredNumber(set, 'reps', setPath, 1); if (set.weight !== undefined) requiredNumber(set, 'weight', setPath);
        });
      });
      if (row.durationMinutes !== undefined) requiredNumber(row, 'durationMinutes', path, 1); optionalString(row, 'notes', path); break;
  }
  return row;
}

export function validateBackup(input: unknown): BackupFile {
  if (!isRecord(input)) invalid('根对象');
  if (input.format !== 'work-life-app-backup') invalid('format');
  if (input.schemaVersion !== 1) throw new BackupValidationError(`不支持的备份版本：${String(input.schemaVersion)}`);
  if (typeof input.exportedAt !== 'string' || Number.isNaN(Date.parse(input.exportedAt))) invalid('exportedAt');
  if (!isRecord(input.data)) invalid('data');
  const validated = {} as BackupFile['data'];
  for (const table of tableNames) {
    const values = input.data[table];
    if (!Array.isArray(values)) invalid(`data.${table}`);
    const rows = values.map((value, index) => validateRow(table, value, index));
    const ids = rows.map((row) => row.id);
    if (new Set(ids).size !== ids.length) invalid(`data.${table} 中有重复 id`);
    validated[table] = rows as never;
  }
  const ids = (table: TableName) => new Set((validated[table] as unknown as Row[]).map((row) => row.id as string));
  const topics = ids('learningTopics'); const projects = ids('researchProjects'); const workouts = ids('workoutPlans');
  for (const [index, plan] of validated.plans.entries()) {
    if (!plan.link) continue;
    const targetIds = plan.link.type === 'learning-topic' ? topics : plan.link.type === 'research-project' ? projects : workouts;
    if (!targetIds.has(plan.link.id)) invalid(`data.plans[${index}].link 关联目标不存在`);
  }
  for (const [index, note] of validated.learningNotes.entries()) if (note.topicId && !topics.has(note.topicId)) invalid(`data.learningNotes[${index}].topicId 关联目标不存在`);
  for (const [index, entry] of validated.researchEntries.entries()) if (entry.projectId && !projects.has(entry.projectId)) invalid(`data.researchEntries[${index}].projectId 关联目标不存在`);
  for (const [index, session] of validated.workoutSessions.entries()) if (session.planId && !workouts.has(session.planId)) invalid(`data.workoutSessions[${index}].planId 关联目标不存在`);
  return { format: 'work-life-app-backup', schemaVersion: 1, exportedAt: input.exportedAt, data: validated };
}

export function parseBackup(text: string): BackupFile {
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new BackupValidationError('无法读取备份文件，请选择有效的 UTF-8 JSON 文件。'); }
  return validateBackup(value);
}

export async function exportBackup(db: AppDatabase, now = new Date()): Promise<BackupFile> {
  const data = await db.transaction<BackupFile['data']>('r', db.tables, async () => ({
    plans: await db.plans.toArray(), memos: await db.memos.toArray(), learningTopics: await db.learningTopics.toArray(), learningNotes: await db.learningNotes.toArray(),
    researchProjects: await db.researchProjects.toArray(), researchEntries: await db.researchEntries.toArray(), workoutPlans: await db.workoutPlans.toArray(), workoutSessions: await db.workoutSessions.toArray(),
  }));
  return { format: 'work-life-app-backup', schemaVersion: 1, exportedAt: now.toISOString(), data };
}

export async function restoreBackup(db: AppDatabase, input: unknown): Promise<void> {
  const backup = validateBackup(input);
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
    for (const table of tableNames) {
      const rows = backup.data[table] as unknown[];
      if (rows.length) await db.table(table).bulkAdd(rows);
    }
  });
}
