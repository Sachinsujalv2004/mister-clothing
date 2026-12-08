export function logPhotoError(
  step: string,
  details: Record<string, string | number | undefined>,
  error: unknown,
  response?: Response,
) {
  const requestId = response?.headers?.get("x-vercel-id") ?? response?.headers?.get("x-amz-request-id");
  const summary = error instanceof Error
    ? { name: error.name, message: error.message.replace(/https?:\/\/\S+/gi, "[URL redacted]").slice(0, 300) }
    : { name: "UnknownError" };
  console.error(`[G2W photo] ${JSON.stringify({
    timestamp: new Date().toISOString(),
    step,
    ...details,
    status: response?.status,
    requestId: requestId ?? undefined,
    error: summary,
  })}`);
}
