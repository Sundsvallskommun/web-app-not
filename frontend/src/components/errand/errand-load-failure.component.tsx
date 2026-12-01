'use client';

import { Alert } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface ErrandLoadFailureProps {
  identifier: string;
  httpStatus?: number;
}

const reasonFor = (httpStatus?: number) =>
  httpStatus === 404 ? 'not_found'
  : httpStatus === 400 ? 'invalid_identifier'
  : 'unknown';

/** Explains why an errand could not be fetched. */
const ErrandLoadFailure = ({ identifier, httpStatus }: ErrandLoadFailureProps) => {
  const { t } = useTranslation();
  return (
    <Alert type="error">
      <Alert.Content>
        <Alert.Content.Title>{t(`supporterrand:error.${reasonFor(httpStatus)}`, { identifier })}</Alert.Content.Title>
      </Alert.Content>
    </Alert>
  );
};

export default ErrandLoadFailure;
