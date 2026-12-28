"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Crosshair, Menu, X } from "lucide-react";

const chapters = [
  {
    n: "01",
    title: "Find the evidence.",
    type: "SOURCE → DECISION",
    description:
      "Separate what was said from what was assumed. Inspect exact quotes, unclear wording and missing decisions.",
    kind: "evidence",
  },
  {
    n: "02",
    title: "Ask what matters.",
    type: "QUESTION → CLARITY",
    description:
      "Prioritize the next useful conversation. Share selected questions and review returned answers before applying them.",
    kind: "questions",
  },
  {
    n: "03",
    title: "Make it tangible.",
    type: "REQUEST → BRIEF",
    description:
      "Get an editable brief immediately. Keep unknowns visible, check deliverables and export a reference for the work.",
    kind: "brief",
  },
  {
    n: "04",
    title: "Protect the agreement.",
    type: "BASELINE → CHANGE",
    description:
      "Compare the next request with reviewed scope. Propose changes, record approval and preserve earlier versions.",
    kind: "scope",
  },
];
export default function NoirHome() {
  const hero = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (window.location.hash.startsWith("#clarify=")) {
      window.location.replace("/workspace" + window.location.hash);
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      if (reduced.matches || !hero.current) return;
      const progress = Math.min(
        1,
        Math.max(0, window.scrollY / (window.innerHeight * 0.75)),
      );
      hero.current.style.setProperty("--depth", String(progress));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    document
      .querySelectorAll(".noir-reveal")
      .forEach((el) => observer.observe(el));
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
  return (
    <main className="noir-home">
      <a className="noir-skip" href="#workflow">
        Skip to workflow
      </a>
      <header className="noir-nav">
        <Link className="noir-wordmark" href="/" aria-label="ScopeLens home">
          <Crosshair size={25} strokeWidth={1.2} /> ScopeLens<span>®</span>
        </Link>
        <nav
          className={menu ? "noir-links is-open" : "noir-links"}
          aria-label="Main navigation"
        >
          <a href="#workflow" onClick={() => setMenu(false)}>
            The workflow
          </a>
          <a href="#principle" onClick={() => setMenu(false)}>
            Our principle
          </a>
          <Link href="/workspace">
            Open workspace <ArrowUpRight size={17} />
          </Link>
        </nav>
        <button
          className="noir-menu"
          aria-label={menu ? "Close navigation" : "Open navigation"}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <section className="noir-hero" ref={hero}>
        <div className="noir-scene" aria-hidden="true">
          <div className="noir-lens">
            <i />
            <i />
            <i />
            <i />
            <div className="lens-cross" />
          </div>
        </div>
        <div className="noir-hero-top">
          <span>BYTECODERS / SCOPE INTELLIGENCE</span>
          <span>FROM REQUEST TO AGREEMENT</span>
        </div>
        <div className="noir-hero-title">
          <span className="noir-kicker">A little less assumption.</span>
          <h1>
            See the
            <br />
            <em>whole</em> scope<span className="noir-period">.</span>
          </h1>
          <span className="noir-side-label">Clearly.</span>
        </div>
        <div className="noir-hero-bottom">
          <a className="noir-scroll" href="#workflow">
            <ArrowDown size={18} />
            <span>SCROLL TO EXPLORE</span>
          </a>
          <p>
            A loose request. A clear starting point.
            <br />
            Turn the conversation into evidence,
            <br />
            decisions, and a brief you can build on.
          </p>
          <Link className="noir-cta" href="/workspace">
            Bring it into focus <ArrowUpRight size={21} />
          </Link>
        </div>
        <div className="noir-hero-caption">
          <span>01 — THE BIG PICTURE</span>
          <span>HUMAN REVIEW. ALWAYS.</span>
        </div>
      </section>
      <section className="noir-work" id="workflow">
        <div className="noir-section-top">
          <span>THE WORKFLOW</span>
          <span>FOUR MOVES. ONE SHARED UNDERSTANDING.</span>
        </div>
        <h2 className="noir-section-title noir-reveal">
          LESS GUESS.
          <br />
          <em>MORE</em> CLARITY.
        </h2>
        <div className="noir-work-grid">
          {chapters.map((chapter) => (
            <Link
              href={`/workspace#view=${chapter.kind === "evidence" ? "graph" : chapter.kind === "scope" ? "scope" : chapter.kind}`}
              className={`noir-project noir-reveal ${chapter.kind}`}
              key={chapter.n}
            >
              <div className="noir-project-art" aria-hidden="true">
                <span className="noir-art-index">/{chapter.n}</span>
                {chapter.kind === "evidence" && (
                  <div className="art-evidence">
                    <span>“Make it modern. Ready ASAP.”</span>
                    <div className="art-connector" />
                    <div>
                      <b>MODERN</b>
                      <span>Design reference?</span>
                      <b>ASAP</b>
                      <span>Which exact date?</span>
                    </div>
                  </div>
                )}
                {chapter.kind === "questions" && (
                  <div className="art-questions">
                    <small>THE NEXT USEFUL CONVERSATION</small>
                    <strong>
                      What does
                      <br />
                      <em>done</em> look like?
                    </strong>
                    <span>01 / ACCEPTANCE CRITERIA</span>
                  </div>
                )}
                {chapter.kind === "brief" && (
                  <div className="art-brief">
                    <small>SCOPELENS / PROJECT BRIEF</small>
                    <b>
                      The starting
                      <br />
                      point.
                    </b>
                    <span>01 — Confirmed deliverables</span>
                    <i />
                    <span>02 — Timeline</span>
                    <i />
                    <span>03 — Open decisions</span>
                    <i />
                  </div>
                )}
                {chapter.kind === "scope" && (
                  <div className="art-scope">
                    <span>BASELINE 01</span>
                    <div />
                    <strong>+</strong>
                    <span>REVIEWED CHANGE</span>
                    <div />
                    <span>BASELINE 02</span>
                  </div>
                )}
                <span className="noir-card-action">
                  <ArrowUpRight size={24} />
                </span>
              </div>
              <div className="noir-project-meta">
                <span>{chapter.type}</span>
                <span>{chapter.n} / 04</span>
              </div>
              <h3>{chapter.title}</h3>
              <p>{chapter.description}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="noir-manifesto" id="principle">
        <span className="noir-section-top">
          THE PRINCIPLE / NO INVENTED CERTAINTY
        </span>
        <div className="noir-reveal">
          <h2>
            Every requirement
            <br />
            needs a <em>reason.</em>
            <br />
            Every unknown
            <br />
            deserves a question.
          </h2>
          <div className="noir-manifesto-line" />
          <p>
            Evidence before agreement.
            <br />
            Your judgment makes the final call.
          </p>
        </div>
        <span className="noir-manifesto-note">
          LOCAL SCANNER INCLUDED · GEMINI OPTIONAL
        </span>
      </section>
      <footer className="noir-footer">
        <Link href="/workspace" className="noir-footer-title">
          FIND YOUR SCOPE <ArrowUpRight />
        </Link>
        <div className="noir-footer-grid">
          <div>
            <span className="noir-footer-label">EXPLORE</span>
            <a href="#workflow">The workflow</a>
            <Link href="/workspace">The workspace</Link>
            <a href="/source.zip" download>
              Source & credits
            </a>
          </div>
          <div>
            <span className="noir-footer-label">
              BUILT FOR THE NEXT CONVERSATION
            </span>
            <p>
              One request.
              <br />
              <em>A clearer way forward.</em>
            </p>
          </div>
          <div>
            <span>ScopeLens / ByteCoders</span>
            <span>Local-first project intelligence.</span>
            <span>© {new Date().getFullYear()} ByteCoders</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
