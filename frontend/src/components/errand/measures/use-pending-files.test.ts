import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { usePendingFiles } from './use-pending-files';

const pdf = (name: string) => new File(['content'], name, { type: 'application/pdf' });

describe('usePendingFiles', () => {
  it('adds the files picked and turns away empty ones', () => {
    const { result } = renderHook(() => usePendingFiles());

    act(() => {
      result.current.fieldProps.onFiles([pdf('plan.pdf'), new File([], 'empty.pdf', { type: 'application/pdf' })]);
    });

    expect(result.current.fieldProps.added.map(({ file }) => file.name)).toEqual(['plan.pdf']);
    expect(result.current.fieldProps.rejected).toEqual(['supporterrand:attachments.rejected.empty']);
    expect(result.current.files.added.map(({ name }) => name)).toEqual(['plan.pdf']);
  });

  it('takes a picked file away again', () => {
    const { result } = renderHook(() => usePendingFiles());
    act(() => {
      result.current.fieldProps.onFiles([pdf('first.pdf'), pdf('second.pdf')]);
    });

    const [first] = result.current.fieldProps.added;
    act(() => {
      if (first) result.current.fieldProps.onRemoveAdded(first.key);
    });

    expect(result.current.files.added.map(({ name }) => name)).toEqual(['second.pdf']);
  });

  it('takes a saved file off and sends its id', () => {
    const { result } = renderHook(() => usePendingFiles([{ id: 'file-1' }, { id: 'file-2' }]));

    act(() => {
      result.current.fieldProps.onRemoveKept('file-1');
    });

    expect(result.current.fieldProps.kept.map(({ id }) => id)).toEqual(['file-2']);
    expect(result.current.files.removedIds).toEqual(['file-1']);
  });
});
