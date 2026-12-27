import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';

import { apiClient } from '@/lib/api/apiClient';

export interface ApiRequest {
  /** Such as "GET /users" */
  route: string;
  body: unknown;
  /** The organization that the request is for */
  organizationId: string | undefined;
}

class Failure {
  constructor(readonly status: number, readonly body: object) {}
}

/** An error answer, as the API sends it. */
export const fail = (status: number, message: string | string[], extra = {}) =>
  new Failure(status, { statusCode: status, message, ...extra });

type Answer = unknown | ((request: ApiRequest) => unknown);

let requests: ApiRequest[] = [];
let unexpected: string[] = [];
export const unexpectedRequests = () => unexpected;

/**
 * Answers the app's API calls. Everything above the network is real, including the
 * request headers. A function as the answer can look at the request, or return a promise.
 */
export function fakeApi(routes: Record<string, Answer>) {
  requests = [];
  unexpected = [];

  apiClient.defaults.adapter = async (config) => {
    const { data, url, method } = config;
    const request: ApiRequest = {
      route: `${method?.toUpperCase()} ${url}`,
      body: typeof data === 'string' ? JSON.parse(data) : data,
      organizationId: config.headers.get('x-tenant-id')?.toString(),
    };
    requests.push(request);

    if (!(request.route in routes)) {
      unexpected.push(request.route);
      throw new AxiosError(`No answer planned for ${request.route}`, 'ERR_NETWORK', config);
    }
    const planned = routes[request.route];
    const answer = await (typeof planned === 'function' ? planned(request) : planned);

    const failed = answer instanceof Failure;
    const response: AxiosResponse = {
      data: failed ? answer.body : answer,
      status: failed ? answer.status : 200,
      statusText: '',
      headers: new AxiosHeaders(),
      config,
    };
    if (failed) throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };

  return {
    /** The requests sent to one route, such as "GET /users" */
    sent: (route: string) => requests.filter((request) => request.route === route),
  };
}
