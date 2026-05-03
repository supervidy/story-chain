"use client";

import { useEffect, useState, useCallback } from "react";

const CHAR_LIMIT = 200;
const TIMER_SECONDS = 30;
const MIN_LINES_TO_COMPLETE = 12;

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
    done: "Call it done!",
    timeUp: "Time is up. Refresh to try again.",
    loading: "Loading story...",
    noStory: "No active story right now. Check back soon.",
    conflict: "Someone just added a line. The story has been updated.",
    submitting: "Submitting...",
    completing: "Publishing...",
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
    done: "¡Terminar historia!",
    timeUp: "Se acabó el tiempo. Actualiza la página para intentarlo de nuevo.",
    loading: "Cargando historia...",
    noStory: "No hay historia activa ahora. Vuelve pronto.",
    conflict: "Alguien acaba de agregar una línea. La historia fue actualizada.",
    submitting: "Enviando...",
    completing: "Publicando...",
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
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");

  const t = ui[language];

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

  useEffect(() => {
    if (hasSubmitted || timeLeft === 0) return;
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [hasSubmitted, timeLeft]);

  function getStoryText() {
    return lines
      .map((l) => language === "es" ? l.content_es || l.content_original : l.content_en || l.content_original)
      .join(" ");
  }

  async function submitLine() {
    setError("");
    const cleanLine = line.trim();
    if (!cleanLine) return setError("Please write a sentence first.");
    if (!story) return setError("No active story.");

    setSubmitting(true);

    let content_en = cleanLine;
    let content_es = cleanLine;
    const source_language = language;

    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanLine,
          targetLanguage: language === "en" ? "es" : "en",
        }),
      });

      const data = await res.json();

      if (language === "en") content_es = data.translated;
      if (language === "es") content_en = data.translated;
    } catch {
      content_en = cleanLine;
      content_es = cleanLine;
    }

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

  async function completeStory() {
    setCompleting(true);
    setError("");

    const res = await fetch("/api/story/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ story_id: story.id }),
    });

    const data = await res.json();
    setCompleting(false);

    if (data.error) {
      setError(data.message || "Could not complete story.");
      return;
    }

    await fetchStory();
  }

  if (loading) return <main style={styles.container}><p>{t.loading}</p></main>;

  return (
    <main style={styles.container}>
      <select value={language} onChange={(e) => setLanguage(e.target.value)} style={styles.langSelect}>
        <option value="en">English</option>
        <option value="es">Español</option>
      </select>

      <h1 style={styles.title}>{t.title}</h1>

      {story && (
        <p style={styles.promptLine}>
          <strong>{t.prompt}:</strong> {language === "es" ? story.prompt_es : story.prompt_en}
        </p>
      )}

      {!hasSubmitted && story && (
        <p style={styles.instruction}>
          {lines.length === 0 ? t.instructionStart : t.instructionContinue}
        </p>
      )}

      <section style={styles.storyBox}>
        {lines.length === 0 ? (
          <p style={styles.blankText}>{t.blank}</p>
        ) : (
          <p>{getStoryText()}</p>
        )}
      </section>

      {!hasSubmitted && story && (
        <>
          <p style={styles.timer}><strong>{t.timeLeft}:</strong> {timeLeft}s</p>

          <textarea
            value={line}
            onChange={(e) => setLine(e.target.value)}
            maxLength={CHAR_LIMIT}
            disabled={timeLeft === 0 || submitting || completing}
            placeholder={t.placeholder}
            style={styles.textarea}
          />

          <p style={styles.charCount}>{CHAR_LIMIT - line.length} {t.charsLeft}</p>

          {error && <p style={styles.error}>{error}</p>}

          <div style={styles.buttonRow}>
            <button onClick={submitLine} disabled={timeLeft === 0 || submitting || completing} style={styles.button}>
              {submitting ? t.submitting : lines.length === 0 ? t.start : t.add}
            </button>

            {lines.length >= MIN_LINES_TO_COMPLETE && (
              <button onClick={completeStory} disabled={submitting || completing} style={styles.doneButton}>
                {completing ? t.completing : t.done}
              </button>
            )}
          </div>
        </>
      )}

      {timeLeft === 0 && !hasSubmitted && <p style={styles.error}>{t.timeUp}</p>}
      {hasSubmitted && <p style={styles.celebration}>👏✨👏</p>}
      {!story && !loading && <p style={styles.instruction}>{t.noStory}</p>}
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
    color: "#1f1a14",
  },
  langSelect: { marginBottom: "20px", fontFamily: "Georgia, serif" },
  title: { fontSize: "28px", marginBottom: "8px" },
  promptLine: { fontSize: "18px", marginBottom: "6px" },
  instruction: { color: "#666", marginBottom: "12px" },
  storyBox: {
    background: "#f8f2e8",
    color: "#2a241d",
    padding: "30px",
    borderRadius: "8px",
    border: "1px solid #e0d2bd",
    minHeight: "160px",
    marginBottom: "25px",
    fontSize: "20px",
  },
  blankText: { color: "#6f6254", margin: 0 },
  timer: { marginBottom: "8px" },
  textarea: {
    width: "100%",
    height: "120px",
    padding: "20px",
    fontFamily: "Georgia, serif",
    fontSize: "18px",
    lineHeight: "1.7",
    background: "#fffaf0",
    color: "#2a241d",
    border: "1px solid #d6c3a5",
    borderRadius: "8px",
    boxSizing: "border-box",
  },
  charCount: { color: "#666", marginTop: "6px" },
  error: { color: "red", marginBottom: "10px" },
  buttonRow: { display: "flex", gap: "12px", alignItems: "center", marginTop: "8px" },
  button: {
    padding: "12px 22px",
    fontSize: "16px",
    fontFamily: "Georgia, serif",
    cursor: "pointer",
  },
  doneButton: {
    padding: "12px 22px",
    fontSize: "16px",
    fontFamily: "Georgia, serif",
    cursor: "pointer",
    background: "#2a241d",
    color: "#fffaf0",
    border: "1px solid #2a241d",
    borderRadius: "4px",
  },
  celebration: { fontSize: "36px", textAlign: "center", marginTop: "30px" },
};
