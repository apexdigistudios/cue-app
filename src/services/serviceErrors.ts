export type CueServiceErrorCode =
  | 'configuration_missing'
  | 'provider_not_configured'
  | 'authentication_required'
  | 'permission_denied'
  | 'invalid_request'
  | 'rate_limited'
  | 'provider_error'
  | 'edge_unavailable'
  | 'request_failed';

export class CueServiceError extends Error {
  constructor(
    public readonly code: CueServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'CueServiceError';
  }
}

export function getCueErrorMessage(error: unknown) {
  if (error instanceof CueServiceError) {
    if (
      error.code === 'configuration_missing' ||
      error.code === 'provider_not_configured'
    ) {
      return 'Standby: Add your EXPO_PUBLIC_GROQ_API_KEY in .env to activate Utipal.';
    }
    if (error.code === 'rate_limited') return error.message;
    return error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
