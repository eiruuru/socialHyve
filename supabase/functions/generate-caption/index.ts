import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { errorResponse, requireClientTeam } from '../_shared/access.ts';
import { captionPrompt, readCaptionRequest, readCaptions } from '../_shared/captions.ts';
import { getServiceClient, requireUser } from '../_shared/supabase.ts';

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY') || '';

/** How the client talks, as saved on the client's page. */
async function savedVoice(clientId: string) {
  const { data } = await getServiceClient().from('clients').select('settings').eq('id', clientId).maybeSingle();
  return data?.settings?.voice;
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  try {
    const body = await req.json().catch(() => ({}));
    if (body.clientId) await requireClientTeam(req, body.clientId);
    else await requireUser(req);

    if (!OPENAI_API_KEY) {
      return jsonResponse({ error: 'OPENAI_API_KEY is not configured on the server.' }, 503);
    }

    const request = readCaptionRequest(body, body.clientId ? await savedVoice(body.clientId) : '');
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You write social media captions for small brands. You sound like the brand, never like an advert.' },
          { role: 'user', content: captionPrompt(request) },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.9,
        max_tokens: 1800,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return jsonResponse({ error: data?.error?.message || 'OpenAI request failed' }, 502);
    }

    const captions = readCaptions(data?.choices?.[0]?.message?.content);
    if (!captions.length) {
      return jsonResponse({ error: 'The AI sent nothing back. Please try again.' }, 502);
    }

    // `caption` is what the app read before there were three.
    return jsonResponse({ captions, caption: captions[0] });
  } catch (err) {
    return errorResponse(err);
  }
});
