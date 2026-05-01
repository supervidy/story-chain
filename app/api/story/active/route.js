import { NextResponse } from 'next/server';
import { supabaseServer } from '../../../../lib/supabase-server';

export async function GET() {
  // Fetch the active story with its prompt
  const { data: story, error } = await supabaseServer
    .from('stories')
    .select('*, prompts(word_en, word_es)')
    .eq('status', 'active')
    .single();

  if (error || !story) {
    return NextResponse.json({ story: null });
  }

  // Fetch all lines in order
  const { data: lines } = await supabaseServer
    .from('story_lines')
    .select('line_number, content_original, source_language, content_en, content_es')
    .eq('story_id', story.id)
    .order('line_number', { ascending: true });

  return NextResponse.json({
    story: {
      id: story.id,
      prompt_en: story.prompts?.word_en,
      prompt_es: story.prompts?.word_es,
      status: story.status,
      line_count: story.line_count,
      lines: lines || [],
    }
  });
}

export async function POST(request) {
  const body = await request.json();
  const { story_id, expected_line_number, content_original, source_language, content_en, content_es } = body;

  // Basic validation
  if (!story_id || !content_original || !expected_line_number) {
    return NextResponse.json({ error: 'INVALID', message: 'Missing required fields.' }, { status: 400 });
  }

  if (content_original.length > 200) {
    return NextResponse.json({ error: 'INVALID', message: 'Line exceeds 200 characters.' }, { status: 400 });
  }

  // Atomic insert via Postgres function
  const { data, error } = await supabaseServer.rpc('add_story_line', {
    p_story_id: story_id,
    p_expected_line_number: expected_line_number,
    p_content_original: content_original,
    p_source_language: source_language,
    p_content_en: content_en || content_original,
    p_content_es: content_es || content_original,
  });

  if (error) {
    if (error.message.includes('CONFLICT')) {
      return NextResponse.json({ error: 'CONFLICT', message: 'Someone else just added a line.' }, { status: 409 });
    }
    if (error.message.includes('STORY_NOT_ACTIVE')) {
      return NextResponse.json({ error: 'STORY_NOT_ACTIVE', message: 'This story is no longer active.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'SERVER_ERROR', message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, data });
}
