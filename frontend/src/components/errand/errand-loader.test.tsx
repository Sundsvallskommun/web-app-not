import { getSupportErrandByNumber } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { render, screen } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandLoader from './errand-loader.component';

// A stand-in for the errand page. The real page starts its own fetches, which kept running after the test that shows
// an errand and made the next test time out.
vi.mock('./errand-view.component', () => ({
  default: ({ errand }: { errand: { title?: string } }) => <h1>{errand.title}</h1>,
}));

vi.mock('@services/supportmanagement/support-errand-service', () => ({ getSupportErrandByNumber: vi.fn() }));

const mockedGetByNumber = vi.mocked(getSupportErrandByNumber);

const axiosErrorWithStatus = (status: number) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

describe('ErrandLoader', () => {
  beforeEach(() => {
    mockedGetByNumber.mockReset();
    useErrandStore.getState().reset();
  });

  it('fetches the errand by its number into the store and shows it', async () => {
    mockedGetByNumber.mockResolvedValue({ errandNumber: 'NOT-11122333', title: 'Ett ärende' });

    render(<ErrandLoader errandNumber="NOT-11122333" />);

    expect(screen.getByLabelText('supporterrand:loading')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Ett ärende' })).toBeInTheDocument();
    expect(mockedGetByNumber).toHaveBeenCalledWith('NOT-11122333');
    expect(useErrandStore.getState().errand).toMatchObject({ errandNumber: 'NOT-11122333' });
  });

  it.each([
    [404, 'supporterrand:error.not_found'],
    [400, 'supporterrand:error.invalid_identifier'],
    [500, 'supporterrand:error.unknown'],
  ])('explains a %i response', async (status, message) => {
    mockedGetByNumber.mockRejectedValue(axiosErrorWithStatus(status));

    render(<ErrandLoader errandNumber="NOT-1" />);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(useErrandStore.getState().errand).toBeUndefined();
  });
});
