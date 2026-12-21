import { FetchConfig } from '@openstax/ts-utils/fetch';
import merge from 'lodash/fp/merge';
import { UnauthenticatedError } from '../app/errors/applicationErrors';

// the assessments url comes from environment.json, so it's passed on every call instead of when the client is made

export interface PublicAssessment {
  id: string;
  // `{ [orn]: phase }`, eg `{ 'https://openstax.org/orn/book:page/<book>:<page>': 'practice' }`
  topics: Record<string, string>;
}

interface PublicAssessmentSearchResponse {
  items: PublicAssessment[];
  meta: { totalPages: number };
}

export interface LaunchEmbedPayload {
  assessmentId: string;
  bookId: string;
  platform: string;
  registrationScope: string;
  // assessment options signed into the launch token
  options?: {
    unlimited_attempts?: boolean;
  };
}

export interface LaunchEmbedResponse {
  token: string;
  launchUrl: string;
}

const apiUrl = (baseUrl: string, path: string) => `${baseUrl.replace(/\/+$/, '')}${path}`;

const assertOk = (response: Response, description: string) => {
  if (!response.ok) {
    throw new Error(`${description} failed with status ${response.status}`);
  }
  return response;
};

export default (getAuthorizedFetchConfig: () => Promise<FetchConfig> = () => Promise.resolve({})) => {
  // launch urls carry the launch token, so they're cached here, out of redux state and error reporting
  const launchUrls = new Map<string, string>();

  return {
    // unauthenticated, and cached on the edge, so it doesn't send credentials
    searchPublicAssessments: async(
      baseUrl: string, filters: { assessmentType: string; scope: string }
    ): Promise<PublicAssessment[]> => {
      const items: PublicAssessment[] = [];
      let page = 1;
      let totalPages = 1;

      do {
        const query = new URLSearchParams({ ...filters, page: String(page) });
        const response = assertOk(
          await fetch(`${apiUrl(baseUrl, '/api/v0/public/assessments')}?${query}`),
          'assessments search'
        );
        const body: PublicAssessmentSearchResponse = await response.json();
        items.push(...body.items);
        totalPages = body.meta.totalPages;
        page++;
      } while (page <= totalPages);

      return items;
    },
    launchEmbed: async(baseUrl: string, payload: LaunchEmbedPayload): Promise<LaunchEmbedResponse> => {
      const response = await fetch(apiUrl(baseUrl, '/api/v0/launch-embed'), merge({
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      }, await getAuthorizedFetchConfig()));

      // the session's credentials are missing (401) or expired (440)
      if (response.status === 401 || response.status === 440) {
        throw new UnauthenticatedError();
      }

      assertOk(response, 'assessments launch');
      const launch: LaunchEmbedResponse = await response.json();
      launchUrls.set(payload.assessmentId, launch.launchUrl);
      return launch;
    },
    // the url of the last launch of an assessment
    cachedLaunchUrl: (assessmentId: string): string | undefined => launchUrls.get(assessmentId),
  };
};
