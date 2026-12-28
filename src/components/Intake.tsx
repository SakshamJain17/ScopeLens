"use client";
import { useRef, useState, useEffect } from "react";
import {
  ArrowUpRight,
  FileUp,
  ImagePlus,
  Mic,
  Square,
  ShieldCheck,
  Sparkles,
  Loader2,
} from "lucide-react";
import ConversationImport, { type CaptureSource } from "./ConversationImport";
import { previewThread } from "@/lib/domain/thread-import";
import { sourceText } from "@/lib/domain/conversation";
import { samples } from "@/lib/samples";
import { readDocument } from "@/lib/import";
import { maskPrivateText } from "@/lib/privacy";
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
export default function Intake({
  onAnalyze,
  busy,
  providerConfigured,
  initialText = "",
  initialTitle = "",
  initialMode = "local",
  error,
}: {
  onAnalyze: (
    title: string,
    text: string,
    mode: "local" | "gemini",
    capture?: CaptureSource,
  ) => void;
  busy: boolean;
  providerConfigured: boolean;
  initialText?: string;
  initialTitle?: string;
  initialMode?: "local" | "gemini";
  error: string;
}) {
  const [showImport, setShowImport] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [text, setText] = useState(initialText);
  const [mode, setMode] = useState(initialMode);
  const [fileError, setFileError] = useState("");
  const [working, setWorking] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const [lang, setLang] = useState("en-IN");
  const fileRef = useRef<HTMLInputElement>(null),
    imageRef = useRef<HTMLInputElement>(null),
    voiceRef = useRef<Recognition | null>(null);
  useEffect(() => () => voiceRef.current?.abort(), []);
  const upload = async (file?: File) => {
    if (!file) return;
    setWorking("Reading document locally…");
    setFileError("");
    try {
      setText(await readDocument(file));
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
    } catch (e) {
      setFileError((e as Error).message);
    } finally {
      setWorking("");
    }
  };
  const transcribe = async () => {
    if (!image) return;
    if (!providerConfigured) {
      setFileError(
        "Screenshot transcription is not enabled on this deployment. Paste text or import a document instead.",
      );
      return;
    }
    setWorking("Transcribing with Gemini…");
    setFileError("");
    try {
      if (image.size > 4 * 1024 * 1024)
        throw new Error("Choose an image smaller than 4 MB.");
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(image);
      });
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data,
          mimeType: image.type,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Transcription failed.");
      setText(result.text);
      setImage(null);
    } catch (e) {
      setFileError((e as Error).message);
    } finally {
      setWorking("");
    }
  };
  const voice = () => {
    if (recording) {
      voiceRef.current?.stop();
      return;
    }
    const browser = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Constructor =
      browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Constructor) {
      setFileError(
        "Voice dictation is unavailable in this browser. Paste or import your request instead.",
      );
      return;
    }
    const r = new Constructor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = false;
    const initial = text;
    r.onresult = (event) => {
      const phrases = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ");
      setText((initial + "\n" + phrases).trim().slice(0, 5000));
    };
    r.onerror = () => {
      setRecording(false);
      setFileError(
        "Dictation stopped. Check browser microphone permissions or paste the text.",
      );
    };
    r.onend = () => setRecording(false);
    voiceRef.current = r;
    try {
      r.start();
      setRecording(true);
      setFileError("");
    } catch {
      setFileError("Microphone could not start. Try pasting the request.");
    }
  };
  const masked = maskPrivateText(text);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (showImport || previewThread(text).format !== "plain") {
          setShowImport(true);
          setFileError("");
          requestAnimationFrame(() =>
            document
              .getElementById("import-heading")
              ?.scrollIntoView({ block: "start" }),
          );
          return;
        }
        onAnalyze(title.trim() || "Untitled project", text, mode);
      }}
      className="intake-form"
    >
      <p className="muted">
        Start with the message you actually received. We’ll keep the evidence
        and the unknowns separate.
      </p>
      <label htmlFor="project-name">Project name</label>
      <input
        id="project-name"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="e.g. Café website"
        maxLength={160}
      />
      <div className="field-heading">
        <label htmlFor="request-text">Original client request</label>
        <span className={text.length > 5000 ? "error-text" : "meta"}>
          {text.length.toLocaleString()} / 5,000
        </span>
      </div>
      <textarea
        id="request-text"
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste the email, WhatsApp message or project request…"
        required
        minLength={3}
        maxLength={5000}
      />
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setShowImport(!showImport);
          setFileError("");
        }}
      >
        {showImport
          ? "Close conversation preview"
          : "Import a conversation — review senders first"}
      </button>
      {showImport && text.trim().length >= 3 && (
        <ConversationImport
          key={text}
          text={text}
          busy={busy}
          onAccept={(capture) =>
            onAnalyze(
              title.trim() || "Untitled project",
              sourceText(capture.messages),
              "local",
              capture,
            )
          }
        />
      )}
      <div className="input-tools">
        <input
          className="sr-only"
          type="file"
          accept=".txt,.md,.eml,.pdf"
          ref={fileRef}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          ref={imageRef}
          onChange={(e) => {
            setImage(e.target.files?.[0] || null);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="tool-button"
          onClick={() => fileRef.current?.click()}
          disabled={!!working}
        >
          <FileUp size={14} /> Document
        </button>
        <button
          type="button"
          className="tool-button"
          onClick={() => imageRef.current?.click()}
          disabled={!!working || !providerConfigured}
          title={
            providerConfigured
              ? "Transcribe a screenshot"
              : "Screenshot transcription is not enabled on this deployment"
          }
        >
          <ImagePlus size={14} /> Screenshot
        </button>
        <button
          type="button"
          className={`tool-button ${recording ? "recording" : ""}`}
          onClick={voice}
        >
          {recording ? <Square size={13} /> : <Mic size={14} />}
          {recording ? "Stop dictation" : "Dictate"}
        </button>
        <select
          aria-label="Dictation language"
          value={lang}
          onChange={(e) => setLang(e.target.value)}
        >
          <option value="en-IN">English</option>
          <option value="hi-IN">Hindi</option>
          <option value="mr-IN">Marathi</option>
        </select>
      </div>
      {image && (
        <div className="notice warning">
          <ImagePlus size={17} />
          <div>
            <b>{image.name}</b>
            <p>
              The complete image will be sent to Gemini. Text masking cannot run
              before transcription. Remove sensitive details first.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="button secondary small"
                onClick={transcribe}
                disabled={!!working}
              >
                Send image & transcribe
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => setImage(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="sample-picker">
        <span className="meta">OR TRY A FICTIONAL REQUEST</span>
        <div>
          {samples.map((s) => (
            <button
              type="button"
              key={s.title}
              onClick={() => {
                setText(s.text);
                setTitle(s.title);
              }}
              className="sample-chip"
            >
              {s.category}
              <ArrowUpRight size={11} />
            </button>
          ))}
        </div>
      </div>
      <div className="mode-picker">
        <label>
          <input
            type="radio"
            name="analysis-mode"
            checked={mode === "local"}
            onChange={() => setMode("local")}
          />
          <span>
            <b>Local scanner</b>
            <small>Rules, quotes and gaps. No request sent.</small>
          </span>
        </label>
        <label>
          <input
            type="radio"
            name="analysis-mode"
            checked={mode === "gemini"}
            disabled={!providerConfigured}
            onChange={() => setMode("gemini")}
          />
          <span>
            <b>Gemini + verification</b>
            <small>
              {providerConfigured
                ? "Richer extraction, verified against your request."
                : "Not enabled on this deployment. Local analysis is available."}
            </small>
          </span>
        </label>
      </div>
      <div className="privacy-note">
        <ShieldCheck size={15} />
        <span>
          {mode === "local"
            ? "Your request stays in this browser during local analysis."
            : `${masked.entries.length} contact detail(s) masked before text is sent to Gemini. Masking is partial; review sensitive information.`}{" "}
          Voice may use your browser’s speech provider.
        </span>
      </div>
      {(error || fileError) && (
        <div role="alert" className="notice error">
          {error || fileError}
        </div>
      )}
      {working && (
        <p role="status" className="muted">
          <Loader2 className="spin" size={14} /> {working}
        </p>
      )}
      <button
        className="button primary full analyze-button"
        disabled={
          busy ||
          showImport ||
          !!working ||
          recording ||
          text.trim().length < 3 ||
          text.length > 5000
        }
      >
        {busy ? (
          <>
            <Loader2 size={16} className="spin" /> Verifying the request…
          </>
        ) : (
          <>
            <Sparkles size={16} />{" "}
            {showImport ? "Review message roles above" : "Analyze this brief"}
            <ArrowUpRight size={16} />
          </>
        )}
      </button>
    </form>
  );
}
