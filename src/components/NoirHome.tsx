"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Volume2, VolumeX } from "lucide-react";
import { armEntrySound } from "@/lib/entry-sound";

export default function NoirHome() {
  const router = useRouter();
  const scene = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState(true);
  const [entering, setEntering] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (window.location.hash.startsWith("#clarify=")) {
      router.replace("/workspace" + window.location.hash);
      return;
    }
    router.prefetch("/workspace");
  }, [router]);
  function enter() {
    if (entering) return;
    setEntering(true);
    armEntrySound(sound);
    router.push("/workspace");
  }
  function move(event: React.PointerEvent<HTMLDivElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 50;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 38;
    scene.current?.style.setProperty("--lens-x", `${x}px`);
    scene.current?.style.setProperty("--lens-y", `${y}px`);
  }
  function reset() {
    setFocused(false);
    scene.current?.style.setProperty("--lens-x", "0px");
    scene.current?.style.setProperty("--lens-y", "0px");
  }
  return (
    <main className={`entry-page ${entering ? "entry-opening" : ""}`}>
      <a className="entry-skip" href="#enter-dashboard">
        Skip to dashboard entry
      </a>
      <header className="entry-header">
        <a className="entry-brand" href="/" aria-label="ScopeLens home">
          <span className="entry-brand-mark" aria-hidden="true" />
          ScopeLens
        </a>
        <span className="entry-team">BY BYTECODERS</span>
        <button
          className="entry-sound"
          type="button"
          aria-pressed={sound}
          onClick={() => setSound(!sound)}
          aria-label={sound ? "Mute entry sound" : "Enable entry sound"}
        >
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
          <span>Sound {sound ? "on" : "off"}</span>
        </button>
      </header>
      <section className="entry-main" aria-labelledby="entry-title">
        <div className="entry-copy">
          <span className="entry-label">PROJECT SCOPE, IN FOCUS</span>
          <h1 id="entry-title">
            A clear brief.
            <br />
            <span>Before you build.</span>
          </h1>
          <p>
            Start with your client’s request. Find the missing decisions, ask
            the right questions, and agree on the work.
          </p>
          <button
            id="enter-dashboard"
            className="entry-button"
            onClick={enter}
            disabled={entering}
          >
            {entering ? "Opening workspace…" : "Enter Dashboard"}
          </button>
          <span className="entry-entry-note">
            No account needed. Local analysis works without a key.
          </span>
        </div>
        <div
          className={`scope-scene ${focused ? "scope-focused" : ""}`}
          ref={scene}
          onPointerMove={move}
          onPointerEnter={() => setFocused(true)}
          onPointerLeave={reset}
        >
          <div className="scope-scene-top">
            <span>REQUEST / 001</span>
            <span>FICTIONAL EXAMPLE</span>
          </div>
          <div className="scope-document" aria-hidden="true">
            <span>CLIENT MESSAGE</span>
            <p>
              We need a café website.
              <br />
              Home, Menu and Contact.
              <br />
              Make it modern.
              <br />
              Ready ASAP.
            </p>
            <div />
            <small>What’s stated. What’s still open.</small>
          </div>
          <div className="scope-instrument" aria-hidden="true">
            <div className="scope-handle" />
            <div className="scope-bezel">
              <div className="scope-ticks" />
              <span className="scope-engraving">SCOPELENS / 01</span>
              <div className="scope-glass">
                <div className="scope-glass-content">
                  <span>CLIENT MESSAGE</span>
                  <p>
                    Make it modern.
                    <br />
                    Ready <mark>ASAP.</mark>
                  </p>
                  <div className="scope-focus-line" />
                  <span className="scope-result-label">OPEN DECISION</span>
                  <strong>Which launch date?</strong>
                </div>
                <div className="scope-glint" />
              </div>
              <span className="scope-magnification">2.0 ×</span>
            </div>
          </div>
          <div className="scope-scene-bottom">
            <span className="scope-status-dot" />
            <span>
              {focused
                ? "Unclear wording found"
                : "Move over the lens to inspect"}
            </span>
            <span className="scope-coordinates" aria-hidden="true">
              51 / 08
            </span>
          </div>
          <span className="sr-only">
            A magnifying glass examines a fictional client message and flags
            “ASAP” as an unresolved launch date.
          </span>
        </div>
      </section>
      <footer className="entry-footer">
        <p>
          <span>01</span> Read the request <i /> <span>02</span> Resolve the
          gaps <i /> <span>03</span> Review the brief
        </p>
        <a href="/source.zip" download>
          Source & credits
        </a>
      </footer>
    </main>
  );
}
