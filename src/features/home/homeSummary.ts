import type { repositories as appRepositories } from '../../data/repositories';
import { countSessionsThisWeek, getLocalWeekRange } from '../../domain/dates';
import type { LearningNote, LearningTopic, Memo, Plan, ResearchEntry, ResearchProject, WorkoutPlan, WorkoutSession } from '../../domain/models';

type Repositories = typeof appRepositories;
export interface HomeSummary {
  todayPlans: Plan[];
  memos: Memo[];
  learningSummary: { topic?: LearningTopic; recentNote?: LearningNote; reviewCount: number };
  researchSummary: { project?: ResearchProject; recentEntry?: ResearchEntry };
  fitnessSummary: { weeklySessionCount: number; todayPlan?: Plan; todayWorkout?: WorkoutPlan; recentSession?: WorkoutSession };
}

export async function getHomeSummary(repos: Repositories, today: string, localDate = new Date()): Promise<HomeSummary> {
  const { start, end } = getLocalWeekRange(localDate);
  const [todayPlans, memos, topics, learningNotes, reviewNotes, projects, researchEntries, sessions, workoutPlans] = await Promise.all([
    repos.plans.listByDate(today), repos.memos.list(), repos.learningTopics.listActive(), repos.learningNotes.list(),
    repos.learningNotes.listNeedingReview(), repos.researchProjects.listActive(), repos.researchEntries.listRecent(1),
    repos.workoutSessions.listBetween(start, end), repos.workoutPlans.list(),
  ]);
  const recentLearning = learningNotes.sort((a, b) => b.date.localeCompare(a.date))[0];
  const todayWorkoutPlan = todayPlans.find((plan) => plan.category === 'fitness');
  const linkedWorkout = todayWorkoutPlan?.link?.type === 'workout-plan' ? workoutPlans.find((item) => item.id === todayWorkoutPlan.link?.id) : undefined;
  return {
    todayPlans, memos: memos.slice(0, 5),
    learningSummary: { topic: topics[0], recentNote: recentLearning, reviewCount: reviewNotes.length },
    researchSummary: { project: projects[0], recentEntry: researchEntries[0] },
    fitnessSummary: {
      weeklySessionCount: countSessionsThisWeek(sessions, localDate), todayPlan: todayWorkoutPlan,
      todayWorkout: linkedWorkout ?? workoutPlans.find((plan) => plan.weeklyDays?.includes(localDate.getDay())),
      recentSession: sessions.sort((a, b) => b.date.localeCompare(a.date))[0],
    },
  };
}
