import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { text, targetLanguage } = await request.json();

    if (!text || !targetLanguage) {
      return NextResponse.json(
        { error: "Missing text or targetLanguage" },
        { status: 400 }
      );
    }

    const sourceLanguage = targetLanguage === "es" ? "en" : "es";

    const url =
      "https://api.mymemory.translated.net/get?q=" +
      encodeURIComponent(text) +
      "&langpair=" +
      sourceLanguage +
      "|" +
      targetLanguage;

    const response = await fetch(url);
    const data = await response.json();

    if (!data.responseData?.translatedText) {
      return NextResponse.json(
        { error: "Translation failed", details: data },
        { status: 500 }
      );
    }

    return NextResponse.json({
      translated: data.responseData.translatedText,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Translation failed", details: error.message },
      { status: 500 }
    );
  }
}
