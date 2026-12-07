import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { DataManagementDialog } from '../features/data-management/DataManagementDialog';

const primaryLinks = [
  { to: '/', label: '首页总览', icon: '⌂', end: true },
  { to: '/today', label: '今日计划', icon: '☑' },
];

const moduleLinks = [
  { to: '/learning', label: 'AI 学习', icon: '✳' },
  { to: '/research', label: '科研工作', icon: '⌕' },
  { to: '/fitness', label: '健身计划', icon: '◷' },
];

function RouteLinks({ links }: { links: typeof primaryLinks }) {
  return links.map(({ to, label, icon, end }) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
      <span className="nav-icon" aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </NavLink>
  ));
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">日</span>
          <span>日常工作台<small>仅本机使用</small></span>
        </div>
        <nav className="primary-nav" aria-label="主导航">
          <RouteLinks links={primaryLinks} />
          <div className="nav-section-label">我的模块</div>
          <RouteLinks links={moduleLinks} />
        </nav>
        <div className="sidebar-footnote"><DataManagementDialog /><span>个人工作与生活</span></div>
      </aside>
      <div className="app-main">{children}</div>
    </div>
  );
}
