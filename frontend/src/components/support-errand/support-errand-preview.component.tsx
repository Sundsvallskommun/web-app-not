'use client';

import { getSupportErrand } from '@services/supportmanagement/support-errand-service';
import { Alert, Disclosure, Spinner } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

type LoadState = { status: 'loading' } | { status: 'loaded' } | { status: 'failed'; httpStatus?: number };

/** A deliberately plain view of a SupportManagement errand, to prove the frontend → backend → SupportManagement chain. */
const SupportErrandPreview = ({ identifier }: { identifier: string }) => {
  const { t } = useTranslation();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const errand = useErrandStore((store) => store.errand);
  const setErrand = useErrandStore((store) => store.setErrand);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    setErrand(undefined);
    getSupportErrand(identifier)
      .then((loadedErrand) => {
        if (cancelled) return;
        setErrand(loadedErrand);
        setState({ status: 'loaded' });
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setState({ status: 'failed', httpStatus: axios.isAxiosError(error) ? error.response?.status : undefined });
      });
    return () => {
      cancelled = true;
    };
  }, [identifier, setErrand]);

  if (state.status === 'loading') {
    return <Spinner size={8} aria-label={t('supporterrand:loading')} />;
  }

  if (state.status === 'failed') {
    const reason =
      state.httpStatus === 404 ? 'not_found'
      : state.httpStatus === 400 ? 'invalid_identifier'
      : 'unknown';
    return (
      <Alert type="error">
        <Alert.Content>
          <Alert.Content.Title>{t(`supporterrand:error.${reason}`, { identifier })}</Alert.Content.Title>
        </Alert.Content>
      </Alert>
    );
  }

  if (!errand) return null;

  const fields: [string, string | undefined][] = [
    [t('supporterrand:field.errandNumber'), errand.errandNumber],
    [t('supporterrand:field.title'), errand.title],
    [t('supporterrand:field.status'), errand.status],
    [t('supporterrand:field.priority'), errand.priority],
    [t('supporterrand:field.assignedUserId'), errand.assignedUserId],
    [t('supporterrand:field.created'), errand.created],
  ];

  return (
    <div className="flex flex-col gap-24">
      <h1>{errand.title ?? errand.errandNumber}</h1>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-24 gap-y-8">
        {fields.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-bold">{label}</dt>
            <dd>{value ?? '–'}</dd>
          </div>
        ))}
      </dl>
      <Disclosure>
        <Disclosure.Header>
          <Disclosure.Title>{t('supporterrand:raw_errand')}</Disclosure.Title>
          <Disclosure.Button aria-label={t('supporterrand:raw_errand')} />
        </Disclosure.Header>
        <Disclosure.Content>
          <pre className="overflow-auto text-small">{JSON.stringify(errand, null, 2)}</pre>
        </Disclosure.Content>
      </Disclosure>
    </div>
  );
};

export default SupportErrandPreview;
