import { render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import ErrandAbout from './errand-about.component';

const valueOf = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe('ErrandAbout', () => {
  it('shows when and through which channel the errand was registered, and how long it has been handled', () => {
    const created = dayjs().subtract(3, 'day').hour(9).minute(5).second(0);
    render(<ErrandAbout errand={{ created: created.toISOString(), channel: 'PHONE', status: 'ONGOING' }} />);
    expect(valueOf('supporterrand:about.registered')).toBe(created.format('YYYY-MM-DD, 09.05'));
    expect(valueOf('supporterrand:about.channel')).toBe('PHONE');
    expect(valueOf('supporterrand:about.handling_time')).toBe('supporterrand:about.days');
  });

  it('shows dashes for a new errand', () => {
    render(<ErrandAbout />);
    expect(valueOf('supporterrand:about.registered')).toBe('–');
    expect(valueOf('supporterrand:about.channel')).toBe('–');
    expect(valueOf('supporterrand:about.handling_time')).toBe('–');
  });
});
