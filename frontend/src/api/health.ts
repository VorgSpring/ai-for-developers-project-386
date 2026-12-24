import { healthResponseSchema, type HealthResponse } from '@app/shared';

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health');
  // 503 is an expected answer: the API works, but the database does not.
  if (!response.ok && response.status !== 503) {
    throw new Error(`Unexpected response status: ${response.status}`);
  }
  return healthResponseSchema.parse(await response.json());
}
