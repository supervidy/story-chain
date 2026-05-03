import { NextResponse } from "next/server";
import { supabaseServer } from "../../../../lib/supabase-server";

export async function POST(request) {
  try {
    const { story_id } = await request.json();

    if (!story_id) {
      return NextResponse.json(
        { error: "INVALID", message: "Missing story_id." },
        { status: 400 }
      );
    }

    const { data: story, error: storyError } = await supabaseServer
      .from("stories")
      .select("id, line_count, status")
      .eq("id", story_id)
      .single();

    if (storyError || !story) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Story not found." },
        { status: 404 }
      );
    }

    if (story.line_count < 12) {
      return NextResponse.json(
        { error: "TOO_SHORT", message: "Story needs at least 12 lines." },
        { status: 400 }
      );
    }

    const { error: updateError } = await supabaseServer
      .from("stories")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", story_id)
      .eq("status", "active");

    if (updateError) {
      return NextResponse.json(
        { error: "SERVER_ERROR", message: updateError.message },
        { status: 500 }
      );
    }

    const { data: prompt } = await supabaseServer
      .from("prompts")
      .select("id")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (prompt?.id) {
      await supabaseServer.from("stories").insert({
        prompt_id: prompt.id,
        status: "active",
        line_count: 0,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: "SERVER_ERROR", message: error.message },
      { status: 500 }
    );
  }
}
