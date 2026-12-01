'use client';

import { useTranslation } from 'react-i18next';

/** Marks a part of the errand view that is not built yet. */
const Placeholder = () => {
  const { t } = useTranslation();
  return <p className="m-0 italic text-dark-secondary">{t('supporterrand:placeholder')}</p>;
};

export default Placeholder;
