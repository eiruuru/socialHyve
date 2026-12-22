export type CaptionRequest = {
  platform: string;
  voice: string;
  draft: string;
  about: string;
  note: string;
  length: '' | 'shorter' | 'longer';
  previous: string[];
};

const PLATFORMS: Record<string, string> = {
  facebook: 'Facebook: a clear first line, then short paragraphs. No hashtags unless the draft has them.',
  instagram: 'Instagram: the first line has to work alone, because the rest is cut off. Put 3 to 5 specific hashtags at the end.',
};

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

export function readCaptionRequest(body: Record<string, unknown>, voice: unknown): CaptionRequest {
  return {
    platform: body.platform === 'facebook' ? 'facebook' : 'instagram',
    voice: text(voice, 1000),
    draft: text(body.baseCaption, 4000),
    about: [text(body.internalName, 200), text(body.label, 100)].filter(Boolean).join(', '),
    note: text(body.note, 300),
    length: body.length === 'shorter' || body.length === 'longer' ? body.length : '',
    previous: (Array.isArray(body.previous) ? body.previous : []).slice(0, 3).map((item) => text(item, 3000)).filter(Boolean),
  };
}

export function captionPrompt(request: CaptionRequest) {
  const { platform, voice, draft, about, note, length, previous } = request;
  const reworking = length && previous.length;
  return [
    reworking
      ? `Make each of these captions clearly ${length}. Keep what each one says and keep them in order.`
      : 'Write three captions for one post. Make them truly different from each other: start each one another way.',
    PLATFORMS[platform],
    voice ? `How this brand talks. Follow it over everything else:\n${voice}` : 'Friendly and plain. Write like a person, not an advert.',
    about && `The post: ${about}`,
    draft && `Draft from the team. Keep its facts:\n${draft}`,
    reworking && `The captions:\n${previous.map((item, index) => `${index + 1}.\n${item}`).join('\n\n')}`,
    !reworking && previous.length && `Already shown and not picked, so go another way:\n${previous.join('\n---\n')}`,
    note && `The team also asks: ${note}`,
    'Never make up prices, dates, places, names or offers that are not given above.',
    'Answer as JSON: {"captions": ["...", "...", "..."]}',
  ].filter(Boolean).join('\n\n');
}

/** Up to three captions out of the model's answer, whatever shape it came in. */
export function readCaptions(answer: unknown): string[] {
  const raw = String(answer ?? '').trim();
  try {
    const parsed = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    const list = Array.isArray(parsed) ? parsed : parsed?.captions;
    if (Array.isArray(list)) {
      return [...new Set(list.map((item) => text(typeof item === 'string' ? item : item?.caption ?? item?.text, 5000)).filter(Boolean))].slice(0, 3);
    }
  } catch {
    // Cut off or not JSON at all.
  }
  return raw && !/^[[{`]/.test(raw) ? [raw] : [];
}
