import type {
  CommentRequest,
  CommentResponse,
  DayResponse,
  ErrorResponse,
  GuessRequest,
  GuessResponse,
  ResultResponse,
  SplashResponse,
} from '../shared/api';

export class ApiError extends Error {
  constructor(readonly body: ErrorResponse) {
    super(body.message);
  }
}

const call = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(path, init);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err: ErrorResponse =
      data &&
      typeof data === 'object' &&
      'type' in data &&
      data.type === 'error'
        ? (data as ErrorResponse)
        : { type: 'error', code: 'internal', message: `HTTP ${res.status}` };
    throw new ApiError(err);
  }
  return data as T;
};

export const api = {
  day: () => call<DayResponse>('/api/day'),
  splash: () => call<SplashResponse>('/api/splash'),
  guess: (body: GuessRequest) =>
    call<GuessResponse>('/api/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  result: (dayId: string) =>
    call<ResultResponse>(`/api/result?dayId=${encodeURIComponent(dayId)}`),
  comment: (body: CommentRequest) =>
    call<CommentResponse>('/api/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
};
