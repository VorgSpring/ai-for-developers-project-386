export function assertOk(response: Response) {
  if (!response.ok) {
    throw new Error(`Unexpected response status: ${response.status}`);
  }
}
