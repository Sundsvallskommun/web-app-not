import { SupportErrandAttachmentChannelEnum } from '@data-contracts/backend/data-contracts';
import { describe, expect, it } from 'vitest';

import { MAX_ATTACHMENT_BYTES } from '../../../config/attachments';
import {
  allPurposeOptions,
  attachmentSource,
  fileProblem,
  formatFileSize,
  isImage,
  matchesFilter,
  newestFirst,
  NO_FILTER,
  NO_PURPOSE,
  purposeLabel,
  purposeOptions,
} from './attachment-helpers';

describe('newestFirst', () => {
  it('puts the most recently received attachment first, falling back on when it was created', () => {
    const old = { id: 'old', received: '2026-11-01T08:00:00+01:00' };
    const recent = { id: 'recent', received: '2026-12-01T08:00:00+01:00' };
    const createdOnly = { id: 'created-only', created: '2026-11-15T08:00:00+01:00' };

    expect(newestFirst([old, recent, createdOnly]).map(({ id }) => id)).toEqual(['recent', 'created-only', 'old']);
  });

  it('leaves the list it is given as it is', () => {
    const attachments = [
      { id: 'a', received: '2026-01-01' },
      { id: 'b', received: '2026-02-01' },
    ];
    newestFirst(attachments);
    expect(attachments.map(({ id }) => id)).toEqual(['a', 'b']);
  });
});

describe('formatFileSize', () => {
  it.each([
    [2_516_582, '2,4 MB'],
    [1_048_576, '1,0 MB'],
    [1_000_000, '977 kB'],
    [430_080, '420 kB'],
    [39, '1 kB'],
    // The limit itself reads as the "50 MB" the handler is told.
    [MAX_ATTACHMENT_BYTES, '50,0 MB'],
  ])('writes %i bytes as %s', (bytes, expected) => {
    expect(formatFileSize(bytes).replace(/\s/g, ' ')).toBe(expected);
  });
});

describe('attachmentSource', () => {
  it('calls a file uploaded in NOT internal and anything else from the customer', () => {
    expect(attachmentSource({ channel: SupportErrandAttachmentChannelEnum.WEB_UI })).toBe('internal');
    expect(attachmentSource({ channel: SupportErrandAttachmentChannelEnum.EMAIL })).toBe('customer');
    expect(attachmentSource({ channel: SupportErrandAttachmentChannelEnum.ESERVICE })).toBe('customer');
  });
});

describe('isImage', () => {
  it('tells images from other files by their type', () => {
    expect(isImage({ mimeType: 'image/png' })).toBe(true);
    expect(isImage({ mimeType: 'application/pdf' })).toBe(false);
    expect(isImage({})).toBe(false);
  });
});

describe('purposes', () => {
  const purposes = [
    { id: 'drawing', name: 'DRAWING', displayName: 'Ritning', sortOrder: 2 },
    { id: 'old', name: 'OLD', displayName: 'Gammal', sortOrder: 0, deprecated: true },
    { id: 'presentation', name: 'PRESENTATION', sortOrder: 1 },
    { name: 'NO_ID' },
  ];

  it('offers the purposes in their order, by display name or else key, without deprecated ones', () => {
    expect(purposeOptions(purposes)).toEqual([
      { id: 'presentation', label: 'PRESENTATION' },
      { id: 'drawing', label: 'Ritning' },
    ]);
  });

  it('keeps a deprecated purpose the attachment already has', () => {
    expect(purposeOptions(purposes, 'old').map(({ id }) => id)).toEqual(['old', 'presentation', 'drawing']);
  });

  it('has no purposes before the metadata is read', () => {
    expect(purposeOptions(undefined)).toEqual([]);
  });

  it('names a purpose by its display name, or else its key', () => {
    expect(purposeLabel({ name: 'DRAWING', displayName: 'Ritning' })).toBe('Ritning');
    expect(purposeLabel({ name: 'DRAWING' })).toBe('DRAWING');
  });
});

describe('fileProblem', () => {
  const sized = (size: number, type: string) => {
    const file = new File(['x'], 'fil', { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
  };

  it('accepts an allowed type within the size limit', () => {
    expect(fileProblem(sized(1000, 'application/pdf'))).toBeUndefined();
  });

  it('accepts a file whose type the browser does not know, which is sent as a byte stream', () => {
    expect(fileProblem(sized(1000, ''))).toBeUndefined();
  });

  it('turns away a type the backend refuses', () => {
    expect(fileProblem(sized(1000, 'text/html'))).toBe('type');
  });

  it('turns away a file that is too large, or empty', () => {
    expect(fileProblem(sized(MAX_ATTACHMENT_BYTES + 1, 'application/pdf'))).toBe('size');
    expect(fileProblem(sized(0, 'application/pdf'))).toBe('empty');
  });
});

describe('allPurposeOptions', () => {
  it('offers every purpose for filtering, deprecated ones too and marked so, in their order', () => {
    expect(
      allPurposeOptions([
        { id: 'drawing', name: 'DRAWING', displayName: 'Ritning', sortOrder: 2 },
        { id: 'old', name: 'OLD', displayName: 'Gammal', sortOrder: 0, deprecated: true },
        { name: 'NO_ID' },
      ])
    ).toEqual([
      { id: 'old', label: 'Gammal', deprecated: true },
      { id: 'drawing', label: 'Ritning', deprecated: false },
    ]);
  });
});

describe('matchesFilter', () => {
  const internal = { id: 'internal', channel: SupportErrandAttachmentChannelEnum.WEB_UI, purpose: { id: 'drawing' } };
  const fromCustomer = { id: 'customer', channel: SupportErrandAttachmentChannelEnum.EMAIL };

  it('lets everything through when nothing is chosen', () => {
    expect(matchesFilter(internal, NO_FILTER)).toBe(true);
    expect(matchesFilter(fromCustomer, NO_FILTER)).toBe(true);
  });

  it('keeps only attachments from the chosen source', () => {
    expect(matchesFilter(internal, { ...NO_FILTER, source: 'customer' })).toBe(false);
    expect(matchesFilter(fromCustomer, { ...NO_FILTER, source: 'customer' })).toBe(true);
  });

  it('keeps attachments with any of the chosen purposes, "no purpose" included', () => {
    expect(matchesFilter(internal, { ...NO_FILTER, purposes: ['drawing'] })).toBe(true);
    expect(matchesFilter(fromCustomer, { ...NO_FILTER, purposes: ['drawing'] })).toBe(false);
    expect(matchesFilter(fromCustomer, { ...NO_FILTER, purposes: ['drawing', NO_PURPOSE] })).toBe(true);
  });

  it('needs both the source and the purpose to match', () => {
    expect(matchesFilter(internal, { source: 'customer', purposes: ['drawing'] })).toBe(false);
  });
});
