import { NextResponse } from 'next/server';

export async function POST(request) {
  const { text, targetLanguage } = await request.json();

  if (!text || !targetLanguage) {
    return NextResponse.json({ error: 'Missing text or targetLanguage' }, { status: 400 });
  }

  try {
    const translated = await translateText(text, targetLanguage);
    return NextResponse.json({ translated });
  } catch (err) {
    console.error('Translation error:', err);
    // If translation fails, return original text so the app doesn't break
    return NextResponse.json({ translated: text });
  }
}

async function translateText(text, targetLanguage) {
  // ─────────────────────────────────────────────────────────────
  // PLACEHOLDER: Replace this block with a real translation API
  //
  // OPTION A — OpenAI:
  //   const res = await fetch('https://api.openai.com/v1/chat/completions', {
  //     method: 'POST',
  //     headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
  //     body: JSON.stringify({
  //       model: 'gpt-4o-mini',
  //       messages: [{ role: 'user', content: `Translate to ${targetLanguage}. Return only the translation:\n${text}` }]
  //     })
  //   });
  //   const data = await res.json();
  //   return data.choices[0].message.content.trim();
  //
  // OPTION B — DeepL:
  //   const res = await fetch('https://api-free.deepl.com/v2/translate', {
  //     method: 'POST',
  //     headers: { Authorization: `DeepL-Auth-Key ${process.env.DEEPL_API_KEY}` },
  //     body: new URLSearchParams({ text, target_lang: targetLanguage.toUpperCase() })
  //   });
  //   const data = await res.json();
  //   return data.translations[0].text;
  //
  // OPTION C — Google Translate:
  //   Use @google-cloud/translate package
  // ─────────────────────────────────────────────────────────────

  // Stub: returns original text until you plug in a real API
  return text;
}
