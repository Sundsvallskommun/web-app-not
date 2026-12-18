'use client';

import { Alert } from '@sk-web-gui/react';
import { ReactNode } from 'react';

/** A short notice in a handover dialog. */
export const Notice = ({ type, children }: { type: 'info' | 'warning' | 'error'; children: ReactNode }) => (
  <Alert type={type}>
    <Alert.Icon />
    <Alert.Content>
      <Alert.Content.Description>{children}</Alert.Content.Description>
    </Alert.Content>
  </Alert>
);

/** A titled part of a handover dialog. */
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-12">
    <h3 className="text-h4-md m-0">{title}</h3>
    {children}
  </section>
);
