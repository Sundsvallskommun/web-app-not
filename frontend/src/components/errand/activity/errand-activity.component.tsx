'use client';

import { Badge, Tabs } from '@sk-web-gui/react';
import { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';

import { FeatureFlag } from '../../../config/feature-flags';
import { useErrandStore, useFeatureFlagStore, useMessagesStore, useNotesStore } from '../../../stores';
import ErrandCard from '../errand-card.component';
import ActivityLog from './activity-log.component';
import ActivityMessages from './activity-messages.component';
import ActivityNotes from './activity-notes.component';
import { useReadMessages } from './messages/read-messages';
import { useReadNotes } from './notes/read-notes';

interface ActivityTab {
  key: 'notes' | 'messages' | 'log';
  Panel: ComponentType;
  /** Shown only while this feature flag is on. */
  flag?: FeatureFlag;
}

const activityTabs: ActivityTab[] = [
  { key: 'notes', Panel: ActivityNotes },
  { key: 'messages', Panel: ActivityMessages },
  { key: 'log', Panel: ActivityLog, flag: 'useActivityLog' },
];

/** The errand's activity: notes, messages and the event log, one tab each. */
const ErrandActivity = () => {
  const { t } = useTranslation();
  const flags = useFeatureFlagStore((state) => state.flags);
  const errandId = useErrandStore((store) => store.errand?.id);
  const notes = useNotesStore((store) => store.notes);
  const messages = useMessagesStore((store) => store.messages);
  useReadNotes(errandId);
  useReadMessages(errandId);
  // Filtered rather than rendered as `{flag && <Tabs.Item>}`: Tabs counts every child, `false` included,
  // which would throw off its arrow-key wrap-around.
  const tabs = activityTabs.filter((tab) => !tab.flag || flags[tab.flag]);
  const counts: Partial<Record<ActivityTab['key'], number>> = {
    notes: notes.status === 'loaded' ? notes.notes.length : undefined,
    messages:
      messages.status === 'loaded' ?
        messages.conversations.reduce(
          (count, conversation) => count + conversation.messages.length,
          messages.messages.length
        )
      : undefined,
  };

  return (
    <ErrandCard title={t('supporterrand:activity.title')}>
      <Tabs>
        {tabs.map(({ key, Panel }) => (
          <Tabs.Item key={key}>
            <Tabs.Button>
              <span className="flex items-center gap-8">
                {t(`supporterrand:activity.tabs.${key}`)}
                {counts[key] ?
                  <Badge size="sm" color="tertiary" inverted counter={counts[key]} />
                : null}
              </span>
            </Tabs.Button>
            <Tabs.Content>
              <Panel />
            </Tabs.Content>
          </Tabs.Item>
        ))}
      </Tabs>
    </ErrandCard>
  );
};

export default ErrandActivity;
