import { UnauthenticatedError } from '../app/errors/applicationErrors';
import createAssessmentsClient from './createAssessmentsClient';

const mockResponse = (status: number, data: any) => Promise.resolve({
  json: () => Promise.resolve(data),
  ok: status >= 200 && status < 300,
  status,
});

describe('createAssessmentsClient', () => {
  const fetchBackup = (global as any).fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = (global as any).fetch = jest.fn();
  });

  afterEach(() => {
    (global as any).fetch = fetchBackup;
  });

  describe('searchPublicAssessments', () => {
    const filters = { assessmentType: 'practiceQuestions', scope: 'https://openstax.org/orn/book/book-id' };

    it('pages through the results without credentials', async() => {
      fetchMock
        .mockReturnValueOnce(mockResponse(200, { items: [{ id: 'a1', topics: {} }], meta: { totalPages: 2 } }))
        .mockReturnValueOnce(mockResponse(200, { items: [{ id: 'a2', topics: {} }], meta: { totalPages: 2 } }));

      const items = await createAssessmentsClient().searchPublicAssessments('https://assessments/', filters);

      expect(items.map(({ id }) => id)).toEqual(['a1', 'a2']);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://assessments/api/v0/public/assessments'
        + '?assessmentType=practiceQuestions&scope=https%3A%2F%2Fopenstax.org%2Forn%2Fbook%2Fbook-id&page=1');
      expect(fetchMock.mock.calls[1][0]).toMatch(/&page=2$/);
    });

    it('throws on an error response', async() => {
      fetchMock.mockReturnValueOnce(mockResponse(500, {}));

      await expect(createAssessmentsClient().searchPublicAssessments('/apps/assessments', filters))
        .rejects.toThrow('assessments search failed with status 500');
    });
  });

  describe('launchEmbed', () => {
    const payload = { assessmentId: 'a1', bookId: 'book-id', platform: 'rex', registrationScope: 'book-id' };

    it('posts the launch with the authorized fetch config', async() => {
      fetchMock.mockReturnValueOnce(mockResponse(201, { launchUrl: 'https://launch', token: 'token' }));
      const client = createAssessmentsClient(() => Promise.resolve({ credentials: 'include' }));

      expect(await client.launchEmbed('/apps/assessments', payload))
        .toEqual({ launchUrl: 'https://launch', token: 'token' });
      expect(fetchMock).toHaveBeenCalledWith('/apps/assessments/api/v0/launch-embed', {
        body: JSON.stringify(payload),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      });
    });

    it('throws on an error response', async() => {
      fetchMock.mockReturnValueOnce(mockResponse(500, {}));

      await expect(createAssessmentsClient().launchEmbed('/apps/assessments', payload))
        .rejects.toThrow('assessments launch failed with status 500');
    });

    it.each([401, 440])('throws an unauthenticated error for a %i response', async(status) => {
      fetchMock.mockReturnValueOnce(mockResponse(status, {}));

      await expect(createAssessmentsClient().launchEmbed('/apps/assessments', payload))
        .rejects.toBeInstanceOf(UnauthenticatedError);
    });
  });

  describe('cachedLaunchUrl', () => {
    const payload = { assessmentId: 'a1', bookId: 'book-id', platform: 'rex', registrationScope: 'book-id' };

    it('caches the last launch url of each assessment, per client', async() => {
      const client = createAssessmentsClient();
      expect(client.cachedLaunchUrl('a1')).toBeUndefined();

      fetchMock
        .mockReturnValueOnce(mockResponse(201, { launchUrl: 'https://launch/1', token: 't1' }))
        .mockReturnValueOnce(mockResponse(201, { launchUrl: 'https://launch/2', token: 't2' }));
      await client.launchEmbed('/apps/assessments', payload);
      await client.launchEmbed('/apps/assessments', payload);

      expect(client.cachedLaunchUrl('a1')).toEqual('https://launch/2');
      expect(createAssessmentsClient().cachedLaunchUrl('a1')).toBeUndefined();
    });

    it('doesn\'t cache a failed launch', async() => {
      const client = createAssessmentsClient();
      fetchMock.mockReturnValueOnce(mockResponse(401, {}));

      await expect(client.launchEmbed('/apps/assessments', payload)).rejects.toThrow();

      expect(client.cachedLaunchUrl('a1')).toBeUndefined();
    });
  });
});
