import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { TodayPage } from './features/plans/TodayPage';
import { LearningPage } from './features/learning/LearningPage';
import { ResearchPage } from './features/research/ResearchPage';
import { FitnessPage } from './features/fitness/FitnessPage';
import { HomePage } from './features/home/HomePage';

function NotFoundPage() {
  return (
    <main className="page-content">
      <h1>页面不存在</h1>
      <Link to="/">返回首页</Link>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell><Outlet /></AppShell>}>
        <Route index element={<HomePage />} />
        <Route path="today" element={<TodayPage />} />
        <Route path="learning" element={<LearningPage />} />
        <Route path="research" element={<ResearchPage />} />
        <Route path="fitness" element={<FitnessPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
