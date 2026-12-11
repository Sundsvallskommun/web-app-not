import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getApiBase } from '@/config/api-config';
import ApiService from '@/services/api.service';
import { mockMunicipalityId, mockSupportErrandId, mockSupportNamespace, mockSupportNoteId, mockUser } from '@/tests/helpers/mock-data';

import {
  createSupportNote,
  deleteSupportNote,
  listSupportNotes,
  removeSupportNoteAttachment,
  updateSupportNote,
  uploadSupportNoteAttachment,
} from './support-note.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const postSpy = vi.spyOn(apiService, 'post');
const patchSpy = vi.spyOn(apiService, 'patch');
const deleteSpy = vi.spyOn(apiService, 'delete');

const errandUrl = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const notesUrl = `${errandUrl}/errand-notes`;
const noteUrl = `${notesUrl}/${mockSupportNoteId}`;
const attachmentId = 'aaaaaaaa-bbbb-4ccc-8ddd-000000000001';
const newNote = { category: 'MEETING', subject: 'Uppstartsmöte', body: 'Gick igenom ansökan', participants: [{ name: 'Kim Testsson' }] };

const errandIs = (status: string) => getSpy.mockResolvedValue({ data: { status }, message: 'success' });

describe('support-note.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('listSupportNotes', () => {
    it('fetches the first page of all the notes by default', async () => {
      getSpy.mockResolvedValue({ data: { notes: [] }, message: 'success' });

      await listSupportNotes(apiService, mockSupportErrandId, {}, mockUser);

      expect(getSpy).toHaveBeenCalledWith({ url: notesUrl, params: { page: 1, limit: 100 }, sentBy: mockUser });
    });

    it('narrows the notes to a category', async () => {
      getSpy.mockResolvedValue({ data: { notes: [] }, message: 'success' });

      await listSupportNotes(apiService, mockSupportErrandId, { category: 'MEETING', page: 2, limit: 10 }, mockUser);

      expect(getSpy).toHaveBeenCalledWith(expect.objectContaining({ params: { page: 2, limit: 10, category: 'MEETING' } }));
    });
  });

  describe('createSupportNote', () => {
    it('writes the note with the role and returns its id', async () => {
      errandIs('NEW');
      postSpy.mockResolvedValue({ data: '', message: 'success', location: `/${notesUrl}/${mockSupportNoteId}` });

      await expect(createSupportNote(apiService, mockSupportErrandId, newNote, mockUser)).resolves.toBe(mockSupportNoteId);
      expect(postSpy).toHaveBeenCalledWith({ url: notesUrl, data: { role: 'HANDLER', ...newNote }, sentBy: mockUser });
    });

    it('refuses a note on a closed errand without writing anything', async () => {
      errandIs('SOLVED');

      await expect(createSupportNote(apiService, mockSupportErrandId, newNote, mockUser)).rejects.toMatchObject({ status: 403 });
      expect(postSpy).not.toHaveBeenCalled();
    });

    it('answers 502 when SupportManagement does not say where the note went', async () => {
      errandIs('NEW');
      postSpy.mockResolvedValue({ data: '', message: 'success' });

      await expect(createSupportNote(apiService, mockSupportErrandId, newNote, mockUser)).rejects.toMatchObject({ status: 502 });
    });
  });

  describe('updateSupportNote', () => {
    it('sends the changes against the version of the note read', async () => {
      errandIs('NEW');
      patchSpy.mockResolvedValue({ data: { id: mockSupportNoteId, body: 'Efter', version: 4 }, message: 'success' });

      await expect(updateSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, { body: 'Efter' }, '"3"', mockUser)).resolves.toEqual({
        id: mockSupportNoteId,
        body: 'Efter',
        version: 4,
      });
      expect(patchSpy).toHaveBeenCalledWith({ url: noteUrl, data: { body: 'Efter' }, headers: { 'If-Match': '"3"' }, sentBy: mockUser });
    });

    it('refuses a change on a closed errand', async () => {
      errandIs('SOLVED');

      await expect(updateSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, { body: 'x' }, '"3"', mockUser)).rejects.toMatchObject({
        status: 403,
      });
      expect(patchSpy).not.toHaveBeenCalled();
    });
  });

  describe('deleteSupportNote', () => {
    it('removes the note against the version read', async () => {
      errandIs('NEW');
      deleteSpy.mockResolvedValue({ data: '', message: 'success' });

      await deleteSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, '"3"', mockUser);

      expect(deleteSpy).toHaveBeenCalledWith({ url: noteUrl, headers: { 'If-Match': '"3"' }, sentBy: mockUser });
    });

    it('refuses to remove a note on a closed errand', async () => {
      errandIs('SOLVED');

      await expect(deleteSupportNote(apiService, mockSupportErrandId, mockSupportNoteId, '"3"', mockUser)).rejects.toMatchObject({ status: 403 });
      expect(deleteSpy).not.toHaveBeenCalled();
    });
  });

  describe('attachments', () => {
    const file = { buffer: Buffer.from('pdf'), mimetype: 'application/pdf', originalname: 'protokoll.pdf' } as Express.Multer.File;

    it('uploads a file to the note as multipart and returns its id', async () => {
      errandIs('NEW');
      postSpy.mockResolvedValue({ data: '', message: 'success', location: `/${errandUrl}/attachments/${attachmentId}` });

      await expect(uploadSupportNoteAttachment(apiService, mockSupportErrandId, mockSupportNoteId, file, mockUser)).resolves.toBe(attachmentId);
      expect(postSpy).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${noteUrl}/attachments`, headers: { 'Content-Type': 'multipart/form-data' }, sentBy: mockUser }),
      );
    });

    it('refuses an upload on a closed errand', async () => {
      errandIs('SOLVED');

      await expect(uploadSupportNoteAttachment(apiService, mockSupportErrandId, mockSupportNoteId, file, mockUser)).rejects.toMatchObject({
        status: 403,
      });
      expect(postSpy).not.toHaveBeenCalled();
    });

    it('unlinks a file from the note', async () => {
      errandIs('NEW');
      deleteSpy.mockResolvedValue({ data: '', message: 'success' });

      await removeSupportNoteAttachment(apiService, mockSupportErrandId, mockSupportNoteId, attachmentId, mockUser);

      expect(deleteSpy).toHaveBeenCalledWith({ url: `${noteUrl}/attachments/${attachmentId}`, sentBy: mockUser });
    });
  });
});
