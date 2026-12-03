'use client';

import { useTranslation } from 'react-i18next';

import ErrandList from './errand-list.component';

const AllErrands = () => {
  const { t } = useTranslation();
  return <ErrandList title={t('errands:all_errands')} />;
};

export default AllErrands;
