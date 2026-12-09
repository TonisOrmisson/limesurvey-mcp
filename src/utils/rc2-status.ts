export function getRc2Status(result: unknown): string | null {
  if (
    result &&
    typeof result === 'object' &&
    'status' in result &&
    typeof (result as { status?: unknown }).status === 'string'
  ) {
    return (result as { status: string }).status;
  }

  return null;
}

/**
 * Tool result for RC2 calls whose success payload never has a `status` key
 * (lists, participant updates, CPDB import): any `status` means failure.
 */
export function rc2ToolResult(summary: string, result: unknown) {
  const status =
    result && typeof result === 'object' && !Array.isArray(result) && 'status' in result
      ? (result as { status: unknown }).status
      : undefined;
  const raw = { type: 'text' as const, text: JSON.stringify(result, null, 2) };
  if (status !== undefined) {
    const message = typeof status === 'string' ? status : JSON.stringify(status);
    return { content: [{ type: 'text' as const, text: `LimeSurvey returned an error: ${message}` }, raw], isError: true };
  }
  return { content: [{ type: 'text' as const, text: summary }, raw] };
}
