import { GoogleGenAI } from '@google/genai';

// Netlify Serverless API bridge for /api/* when hosted purely statically on Netlify
export default async function handler(req: Request) {
  const url = new URL(req.url);
  if (url.pathname.endsWith('/health')) {
    return new Response(
      JSON.stringify({ ok: true, runtime: 'netlify-functions', timezone: 'Asia/Karachi' }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }

  if (url.pathname.endsWith('/ai-ping') && req.method === 'POST') {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const out = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: 'Respond with OK.',
    });
    return new Response(JSON.stringify({ ok: true, text: out.text }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response(
    JSON.stringify({
      info: 'Full Express + SQLite backend runs via server.ts. Point APP_URL or deploy full-stack server for persistent database operations.',
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}
