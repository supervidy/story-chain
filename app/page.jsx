"use client";

import { useEffect, useState, useCallback } from "react";

const CHAR_LIMIT = 200;
const TIMER_SECONDS = 30;

const ui = {
  en: {
    title: "Story Chain",
    prompt: "Prompt",
    instructionStart: "You are starting this story. Write the first sentence.",
    instructionContinue: "Add one sentence to continue the story.",
    blank: "The page is blank. Begin the story.",
    timeLeft: "Time left",
    placeholder: "Write one sentence here...",
    charsLeft: "characters left",
    start: "Start Story",
    add: "Add My Line",
    timeUp: "Time is up. Refresh to try again.",
    loading: "Loading story...",
    noStory: "No active story right now. Check back soon.",
    conflict: "Someone just added a line. The story has been updated.",
    submitting: "Submitting...",
  },
  es: {
    title: "Cadena de Historias",
    prompt: "Palabra",
    instructionStart: "Estás empezando esta historia. Escribe la primera oración.",
    instructionContinue: "Agrega una oración para continuar la historia.",
    blank: "La página está en blanco. Empieza la historia.",
    timeLeft: "Tiempo restante",
    placeholder: "Escribe una oración aquí...",
    charsLeft: "caracteres restantes",
    start: "Empezar historia",
    add: "Agregar mi línea",
    timeUp: "Se acabó el tiempo. Actualiza la página para intentarlo de nuevo.",
    loading: "Cargando historia...",
    noStory: "No hay historia activa ahora. Vuelve pronto.",
    conflict: "Alguien acaba de agregar una línea. La historia fue actualizada.",
    submitting: "Enviando...",
  },
};

export default function Home() {
  const [language, setLanguage] = useState("en");
  const [story, setStory] = useState(null);
  const [lines, setLines] = useState([]);
  const [line, setLine] = useState("");
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const t = ui[language];

  // Fetch active story from our API route
  const fetchStory = useCallback(async () => {
    const res = await fetch("/api/story/active");
    const data = await res.json();
    setStory(data.story);
    setLines(data.story?.lines || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStory();
  }, [fetchStory]);

  // Countdown timer — stops when submitted or time runs out
  useEffect(() => {
    if (hasSubmitted || timeLeft === 0) return;
    const timer = setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [hasSubmitted, timeLeft]);

  // Build story text for display — use language-specific version
  function getStoryText() {
    return lines
      .map((l) => {
        if (language === "es") return l.content_es || l.content_original;
        return l.content_en || l.content_original;
      })
      .join(" ");
  }

  async function submitLine() {
    setError("");
    const cleanLine = line.trim();
    if (!cleanLine) return setError("Please write a sentence first.");
    if (!story) return setError("No active story.");

    setSubmitting(true);

    // Step 1: Detect language and translate server-side
    let content_en = cleanLine;
    let content_es = cleanLine;
    let source_language = "en";

    try {
      // Detect language (simple heuristic — replace with real detection later)
      // For now we assume the UI language matches the input language
      source_language = language;

      if (language === "en") {
        // Translate English → Spanish
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: cleanLine, targetLanguage: "es" }),
        });
        const data = await res.json();
        content_es = data.translated;
      } else {
        // Translate Spanish → English
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: cleanLine, targetLanguage: "en" }),
        });
        const data = await res.json();
        content_en = data.translated;
      }
    } catch {
      // Translation failed — continue with original text for both
      content_en = cleanLine;
      content_es = cleanLine;
    }

    // Step 2: Submit line to DB via API
    const res = await fetch("/api/story/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        story_id: story.id,
        expected_line_number: lines.length + 1,
        content_original: cleanLine,
        source_language,
        content_en,
        content_es,
      }),
    });

    const data = await res.json();
    setSubmitting(false);

    if (data.error === "CONFLICT") {
      await fetchStory();
      setError(t.conflict);
      return;
    }

    if (data.error) {
      setError(data.message);
      return;
    }

    setLine("");
    setHasSubmitted(true);
    await fetchStory();
  }

  if (loading) {
    return <main style={styles.container}><p>{t.loading}</p></main>;
  }

  return (
    <main style={styles.container}>

      {/* Language toggle */}
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        style={styles.langSelect}
      >
        <option value="en">English</option>
        <option value="es">Español</option>
      </select>

      <h1 style={styles.title}>{t.title}</h1>

      {/* Prompt word */}
      {story && (
        <p style={styles.promptLine}>
          <strong>{t.prompt}:</strong>{" "}
          {language === "es" ? story.prompt_es : story.prompt_en}
        </p>
      )}

      {/* Instruction (only before submission) */}
      {!hasSubmitted && story && (
        <p style={styles.instruction}>
          {lines.length === 0 ? t.instructionStart : t.instructionContinue}
        </p>
      )}

      {/* Story display */}
      <section style={styles.storyBox}>
        {lines.length === 0 ? (
          <p style={styles.blankText}>{t.blank}</p>
        ) : (
          <p>{getStoryText()}</p>
        )}
      </section>

      {/* Input area (hidden after submission) */}
      {!hasSubmitted && story && (
        <>
          <p style={styles.timer}>
            <strong>{t.timeLeft}:</strong> {timeLeft}s
          </p>

          <textarea
            value={line}
            onChange={(e) => setLine(e.target.value)}
            maxLength={CHAR_LIMIT}
            disabled={timeLeft === 0 || submitting}
            placeholder={t.placeholder}
            style={styles.textarea}
          />

          <p style={styles.charCount}>
            {CHAR_LIMIT - line.length} {t.charsLeft}
          </p>

          {error && <p style={styles.error}>{error}</p>}

          <button
            onClick={submitLine}
            disabled={timeLeft === 0 || submitting}
            style={styles.button}
          >
            {submitting
              ? t.submitting
              : lines.length === 0
              ? t.start
              : t.add}
          </button>
        </>
      )}

      {/* Time up message */}
      {timeLeft === 0 && !hasSubmitted && (
        <p style={styles.error}>{t.timeUp}</p>
      )}

      {/* Success state */}
      {hasSubmitted && (
        <p style={styles.celebration}>👏✨👏</p>
      )}

      {/* No story state */}
      {!story && !loading && (
        <p style={styles.instruction}>{t.noStory}</p>
      )}

    </main>
  );
}

const styles = {
  container: {
    maxWidth: "650px",
    margin: "50px auto",
    padding: "0 20px",
    fontFamily: "Georgia, serif",
    lineHeight: "1.7",
  },
  langSelect: {
    marginBottom: "20px",
    fontFamily: "Georgia, serif",
  },
  title: {
    fontSize: "28px",
    marginBottom: "8px",
  },
  promptLine: {
    fontSize: "18px",
    marginBottom: "6px",
  },
  instruction: {
    color: "#666",
    marginBottom: "12px",
  },
  storyBox: {
    background: "#f8f2e8",
    padding: "30px",
    borderRadius: "8px",
    border: "1px solid #e0d2bd",
    minHeight: "160px",
    marginBottom: "25px",
    fontSize: "20px",
  },
  blankText: {
    color: "#999",
    margin: 0,
  },
  timer: {
    marginBottom: "8px",
  },
  textarea: {
    width: "100%",
    height: "120px",
    padding: "20px",
    fontFamily: "Georgia, serif",
    fontSize: "18px",
    lineHeight: "1.7",
    background: "#fffaf0",
    border: "1px solid #d6c3a5",
    borderRadius: "6px",
    boxSizing: "border-box",
  },
  charCount: {
    color: "#666",
    marginTop: "6px",
  },
  error: {
    color: "red",
    marginBottom: "10px",
  },
  button: {
    padding: "12px 22px",
    fontSize: "16px",
    fontFamily: "Georgia, serif",
    cursor: "pointer",
    marginTop: "8px",
  },
  celebration: {
    fontSize: "36px",
    textAlign: "center",
    marginTop: "30px",
  },
};
