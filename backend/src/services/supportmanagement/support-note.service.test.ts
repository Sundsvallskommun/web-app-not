import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SupportNoteType } from '@/config/support-notes';
import ApiService from '@/services/api.service';
import {
  mockCitizenPartyId,
  mockMunicipalityId,
  mockSecondarySupportErrandId,
  mockSupportErrandId,
  mockSupportNamespace,
  mockSupportNoteId,
  mockUser,
} from '@/tests/helpers/mock-data';

import { createSupportNote, deleteSupportNote, updateSupportNote } from './support-note.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const postSpy = vi.spyOn(apiService, 'post');
const patchSpy = vi.spyOn(apiService, 'patch');
const deleteSpy = vi.spyOn(apiService, 'delete');

const errandUrl = `supportmanagement/18.5/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const noteUrl = `${errandUrl}/notes/${mockSupportNoteId}`;
const savedComment = { id: mockSupportNoteId, caseId: mockSupportErrandId, context: 'SUPPORT', subject: 'Samtal', body: 'Före' };

/** Answers the errand and the note by url. */
const upstreamHas = (errand: object, note: object = savedComment) =>
  getSpy.mockImplementation(({ url }: { url?: string }) => Promise.resolve({ data: url === errandUrl ? errand : note, message: 'success' }));

describe('support-note.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('createSupportNote', () => {
    it('writes a comment with the default subject, the role and the handler as writer, and returns its id', async () => {
      upstreamHas({ status: 'NEW' });
      postSpy.mockResolvedValue({ data: '', message: 'success', location: `/${errandUrl}/notes/${mockSupportNoteId}` });

      await expect(createSupportNote(apiService, mockSupportErrandId, { body: 'Ringde kunden' }, mockUser)).resolves.toBe(mockSupportNoteId);
      expect(postSpy).toHaveBeenCalledWith({
        url: `${errandUrl}/notes`,
        data: { context: 'SUPPORT', role: 'HANDLER', subject: 'Anteckning', body: 'Ringde kunden', createdBy: mockUser.name },
        sentBy: mockUser,
      });
    });

    it('writes a tjänsteanteckning with its own subject and party', async () => {
      upstreamHas({ status: 'NEW' });
      postSpy.mockResolvedValue({ data: '', message: 'success', location: `/${errandUrl}/notes/${mockSupportNoteId}` });

      await createSupportNote(
        apiService,
        mockSupportErrandId,
        { body: 'Beslut meddelat', subject: 'Beslut', noteType: SupportNoteType.PUBLIC, partyId: mockCitizenPartyId },
        mockUser,
      );

      expect(postSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ context: 'SERVICE_NOTE', subject: 'Beslut', partyId: mockCitizenPartyId }) as unknown,
        }),
      );
    });

    it('refuses a note on a closed errand without writing anything', async () => {
      upstreamHas({ status: 'SOLVED' });

      await expect(createSupportNote(apiService, mockSupportErrandId, { body: 'Sent' }, mockUser)).rejects.toMatchObject({ status: 403 });
      expect(postSpy).not.toHaveBeenCalled();
    });

    it('answers 502 when SupportManagement does not say where the note went', async () => {
      upstreamHas({ status: 'NEW' });
      postSpy.mockResolvedValue({ data: '', message: 'success' });

      await expect(createSupportNote(apiService, mockSupportErrandId, { body: 'x' }, mockUser)).rejects.toMatchObject({ status: 502 });
    });
  });

  describe('updateSupportNote', () => {
    it('keeps the subject when none is sent and records the handler as modifier', async () => {
      upstreamHas({ status: 'NEW' });
      patchSpy.mockResolvedValue({ data: { ...savedComment, body: 'Efter' }, message: 'success' });

      await updateSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, { body: 'Efter' }, mockUser);

      expect(patchSpy).toHaveBeenCalledWith({
        url: noteUrl,
        data: { subject: 'Samtal', body: 'Efter', modifiedBy: mockUser.name },
        sentBy: mockUser,
      });
    });

    it('sets a new subject when one is sent', async () => {
      upstreamHas({ status: 'NEW' });
      patchSpy.mockResolvedValue({ data: savedComment, message: 'success' });

      await updateSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, { body: 'Efter', subject: 'Uppföljning' }, mockUser);

      expect(patchSpy).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ subject: 'Uppföljning' }) as unknown }));
    });

    it('answers 404 for a note that belongs to another errand', async () => {
      upstreamHas({ status: 'NEW' }, { ...savedComment, caseId: mockSecondarySupportErrandId });

      await expect(updateSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, { body: 'x' }, mockUser)).rejects.toMatchObject({
        status: 404,
      });
      expect(patchSpy).not.toHaveBeenCalled();
    });

    it('refuses to change a tjänsteanteckning', async () => {
      upstreamHas({ status: 'NEW' }, { ...savedComment, context: 'SERVICE_NOTE' });

      await expect(updateSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, { body: 'x' }, mockUser)).rejects.toMatchObject({
        status: 403,
      });
      expect(patchSpy).not.toHaveBeenCalled();
    });
  });

  describe('deleteSupportNote', () => {
    it('removes a comment on an open errand', async () => {
      upstreamHas({ status: 'NEW' });
      deleteSpy.mockResolvedValue({ data: '', message: 'success' });

      await deleteSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, mockUser);

      expect(deleteSpy).toHaveBeenCalledWith({ url: noteUrl, sentBy: mockUser });
    });

    it('refuses to remove a note on a closed errand', async () => {
      upstreamHas({ status: 'SOLVED' });

      await expect(deleteSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, mockUser)).rejects.toMatchObject({ status: 403 });
      expect(deleteSpy).not.toHaveBeenCalled();
    });
  });
});
