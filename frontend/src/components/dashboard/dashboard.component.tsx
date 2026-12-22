'use client';

import ErrandCard from '@components/errand/errand-card.component';
import Placeholder from '@components/errand/placeholder.component';
import { useTranslation } from 'react-i18next';

import DashboardGreeting from './dashboard-greeting.component';
import MyErrands from './my-errands.component';
import MyTodos from './my-todos.component';

/** Mitt arbete: the handler's start page. */
const Dashboard = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-32">
      <DashboardGreeting />
      <div className="grid gap-24 lg:grid-cols-[2fr_1fr]">
        <ErrandCard title={t('dashboard:events.title')}>
          <Placeholder />
        </ErrandCard>
        <MyTodos />
      </div>
      <MyErrands />
    </div>
  );
};

export default Dashboard;
