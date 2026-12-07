export type PlanCategory = 'general' | 'learning' | 'research' | 'fitness';

export type PlanLink =
  | { type: 'learning-topic'; id: string }
  | { type: 'research-project'; id: string }
  | { type: 'workout-plan'; id: string };

export interface Plan {
  id: string;
  title: string;
  date: string;
  startDate?: string;
  endDate?: string;
  time?: string;
  category: PlanCategory;
  link?: PlanLink;
  notes?: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Memo {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  displayTime?: string;
}

export interface LearningTopic {
  id: string;
  name: string;
  goal?: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface LearningNote {
  id: string;
  title: string;
  topicId?: string;
  topicNameSnapshot: string;
  date: string;
  content: string;
  reviewStatus: 'needed' | 'done';
  createdAt: string;
  updatedAt: string;
}

export interface ResearchProject {
  id: string;
  name: string;
  goal?: string;
  status: 'active' | 'archived';
  stage?: string;
  nextMilestone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchEntry {
  id: string;
  title: string;
  projectId?: string;
  projectNameSnapshot: string;
  date: string;
  process?: string;
  result?: string;
  nextStep?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutPlanExercise {
  id: string;
  name: string;
  targetSets: number;
  targetReps: number;
  targetWeight?: number;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  weeklyDays?: number[];
  exercises: WorkoutPlanExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSet {
  reps: number;
  weight?: number;
}

export interface WorkoutExerciseLog {
  id: string;
  name: string;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  date: string;
  planId?: string;
  planNameSnapshot: string;
  exercises: WorkoutExerciseLog[];
  durationMinutes?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type Entity =
  | Plan
  | Memo
  | LearningTopic
  | LearningNote
  | ResearchProject
  | ResearchEntry
  | WorkoutPlan
  | WorkoutSession;
