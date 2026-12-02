'use client';

import { Alert } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface ErrandLoadFailureProps {
  identifier: string;
  httpStatus?: number;
}

const reasonByHttpStatus: Partial<Record<number, string>> = {
  400: 'invalid_identifier',
  404: 'not_found',
};

const reasonFor = (httpStatus?: number): string =>
  (httpStatus === undefined ? undefined : reasonByHttpStatus[httpStatus]) ?? 'unknown';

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
