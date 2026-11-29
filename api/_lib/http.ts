export function jsonError(error: string, status: number) {
    return new Response(JSON.stringify({ error }), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

// At least two letters or digits. Blocks "", ".", "a" and similar, which the model can only answer with chatter.
export const hasWords = (text: string) => (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2;

// The catch-all for every route. Never pass a provider's status or message through: their 401 would read as
// "sign in again" and their text can leak account details. badInput is what the user sees for a 400.
export function routeError(error: any, badInput: string) {
    console.error('API Error:', error);
    if (error?.name === 'SyntaxError' || error?.name === 'InvalidCharacterError') return jsonError('Invalid request', 400);
    if (error?.status === 400) return jsonError(badInput, 400);
    if (error?.status === 429) return jsonError('Rambly is busy right now. Try again in a minute.', 503);
    return jsonError('Something went wrong. Please try again.', 502);
}
