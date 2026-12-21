import { Investigation } from "./Investigation";
import { Listen } from "./Guide";
import { VidurMark } from "./Identity";
import React, { useState, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Play,
  Pause,
  ChevronDown,
  ShieldCheck,
  Check,
  Mic,
  Users,
  Clock,
  Plus,
  Minus,
  FileCheck2,
  Sparkles,
  Menu,
  X,
  BookOpen,
  ArrowUp,
  Lock,
  Languages,
  History,
  Headphones,
} from "lucide-react";
import { lines, script, content } from "./logic";
import "./front.css";
const moments = ["Proposal", "Amendment", "Decision", "Action item"];
function Preview() {
  return (
    <div className="previewStack">
      <div className="behind" />
      <div className="noteSheet">
        <svg className="paperclip" viewBox="0 0 48 100">
          <path
            d="M32 35V17 C32 -3 6 -3 6 17V76 Q6 99 22 99Q39 99 39 76V20"
            fill="none"
            stroke="#b2b8ad"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M32 36V19Q32 10 23 11Q15 11 15 20V73Q15 82 24 82Q32 82 32 73V24"
            fill="none"
            stroke="#858d86"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
        <div className="row between">
          <small>FESTIVAL COMMITTEE</small>
          <FileCheck2 />
        </div>
        <h3>Festival planning</h3>
        <div className="lined">
          Marketing budget · ₹25,000
          <br />
          <mark>Draft · Check against audio</mark>
        </div>
        <div className="audioNote">
          <small>
            <AudioLines /> Hear the decision
          </small>
          <Listen src="/sample.mp3" line="[00:14]" end={21} />
        </div>
        <small className="synthetic">Example minutes · Synthetic audio</small>
      </div>
    </div>
  );
}
const steps = [
  [
    Headphones,
    "Capture the discussion",
    "Record with consent or import a transcript from Meet or Zoom. Give each speaker a name and keep the original timestamps.",
    "00:00",
    "Kabir",
    "I propose ₹25,000 for festival marketing.",
  ],
  [
    FileCheck2,
    "Verify the minutes",
    "MinuteProof highlights conflicting amounts. Play the original line, compare the draft and choose which correction to make.",
    "00:14",
    "Meera",
    "The committee approved ₹18,000 for festival marketing.",
  ],
  [
    ShieldCheck,
    "Approve a revision",
    "The secretary submits the draft. The president can request changes or approve that exact version before publishing.",
    "01",
    "Approved revision",
    "Marketing · ₹18,000",
  ],
  [
    History,
    "Carry the work forward",
    "Send the incoming committee a handover with published decisions, open commitments and the people responsible.",
    "Fri",
    "Asha",
    "Contact the print vendor.",
  ],
];
const cards = [
  [
    "Why did we reduce the budget?",
    "Asha said the club already had printed banners. Meera confirmed the lower amount of ₹18,000.",
    "00:06 – 00:14",
  ],
  [
    "Who is contacting the vendor?",
    "Asha volunteered to contact the print vendor by Friday.",
    "00:21",
  ],
  [
    "What did the club originally propose?",
    "Kabir proposed ₹25,000. The committee subsequently approved ₹18,000.",
    "00:00 – 00:14",
  ],
];
const faqs = [
  [
    "Can I try Manent without signing up?",
    "Yes. Explore the demo to review a fictional meeting with synthetic audio. Any changes you make in this sandbox disappear on reload.",
  ],
  [
    "Can we use a meeting we already recorded?",
    "Yes. Import audio, video or a text transcript with participant consent. For best results include timestamps and speaker labels.",
  ],
  [
    "Can Vidur approve a decision?",
    "No. Vidur retrieves evidence and suggests follow-ups. Only an authorized president can approve a revision submitted by another person.",
  ],
  [
    "Which languages can we use?",
    "The speech selector includes English, Hindi, Marathi, Tamil, Telugu, Kannada, Bengali, Gujarati, Malayalam and Punjabi. Check the text carefully, especially when switching languages. English is the main review language.",
  ],
  [
    "Who can see a private meeting?",
    "Only invited participants can open the meeting. A president needs to be included to review private minutes. Use fictional or non-sensitive material during the preview.",
  ],
];
export default function Front({ demo, auth, Logo }) {
  const [step, S] = useState(0),
    [question, Q] = useState(0),
    [menu, M] = useState(false),
    [faq, F] = useState(0);
  const guest = import.meta.env.VITE_GUEST_ONLY === "true";
  const start = guest ? () => demo() : () => auth("register");
  return (
    <div className="front clear" id="top">
      <div className="vista">
        <header>
          <a href="#top" aria-label="Manent home">
            <Logo />
          </a>
          <nav
            id="site-links"
            className={menu ? "opened" : ""}
            onClick={() => M(false)}
          >
            <a href="#product">How it works</a>
            <a href="#vidur">Ask Vidur</a>

            <a href="#faq">FAQ</a>
            {!guest && (
              <button
                className="plain compactLogin"
                onClick={() => auth("login")}
              >
                Sign in
              </button>
            )}
          </nav>
          <div className="row">
            {!guest && (
              <button className="plain" onClick={() => auth("login")}>
                Sign in
              </button>
            )}
            <button className="ink" onClick={start}>
              {guest ? "Open demo" : "Get started"} <ArrowUpRight />
            </button>
            <button
              aria-label="Menu"
              aria-expanded={menu}
              aria-controls="site-links"
              className="plain hamburger"
              onClick={() => M(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </header>
        <div className="fold">
          <div className="message">
            <h1>
              Meeting minutes
              <br />
              you can <em>trust.</em>
            </h1>
            <p>
              Did the committee approve ₹25,000, or just discuss it? Check the
              recording before the draft becomes official.
            </p>
            <Investigation demo={demo} />
            <br />
            <button onClick={demo} className="caseLink">
              Try a sample meeting <ArrowRight />
            </button>
            <small>No login or microphone needed. Reload to reset.</small>
          </div>
          <Preview />
        </div>
      </div>
      <section className="process" id="product">
        <div className="eyebrow">01　 /　 Inside Manent</div>
        <h2>
          One meeting. <em>A lasting record.</em>
        </h2>
        <div className="split">
          <div>
            {steps.map(([I, n, p], i) => (
              <button
                key={n}
                aria-expanded={step === i}
                className="phase"
                onClick={() => S(i)}
              >
                <I />
                <span>
                  {n}
                  {step === i && <p>{p}</p>}
                </span>
                {step === i ? <Minus /> : <Plus />}
              </button>
            ))}
          </div>
          <div className="illustration">
            <div key={step} className="sheet">
              <strong>
                <AudioLines /> {steps[step][4]}{" "}
                <small className="push">{steps[step][3]}</small>
              </strong>
              <blockquote>{steps[step][5]}</blockquote>
              {step === 1 ? (
                <div className="fix">
                  <span>
                    <s>₹25,000</s> <ArrowRight /> ₹18,000
                  </span>
                  <Check />
                </div>
              ) : (
                <small>{steps[step][1]}</small>
              )}
              <button className="plain" onClick={demo}>
                Try it in the demo <ArrowUpRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      <div className="dusk" id="vidur">
        <section className="split">
          <div>
            <div className="eyebrow">02　 /　 Meet Vidur</div>
            <h2>
              Ask the room.
              <br />
              <em>Even months later.</em>
            </h2>
            <p>
              Find the line that settled a debate or the person who took on a
              task. Follow the source back to the meeting.
            </p>
            {cards.map(([q], i) => (
              <button
                key={q}
                aria-pressed={question === i}
                onClick={() => Q(i)}
              >
                {q}
                <ArrowUpRight />
              </button>
            ))}
          </div>
          <div key={question} className="reply">
            <div className="orb">
              <VidurMark />
            </div>
            <small>VIDUR　 /　 EXAMPLE ANSWER</small>
            <blockquote>{cards[question][1]}</blockquote>
            <button onClick={demo}>
              <AudioLines /> Festival planning　{cards[question][2]}
            </button>
          </div>
        </section>
      </div>
      <section id="teams">
        <div className="eyebrow">03　 /　 Built for campus teams</div>
        <h2>
          New committee. <em>Same memory.</em>
        </h2>
        <div className="tiles">
          {[
            [
              BookOpen,
              "For secretaries",
              "Start with a draft, check each claim and export the version the committee approved.",
            ],
            [
              Users,
              "For presidents",
              "Review the original discussion, request changes and publish decisions under your name.",
            ],
            [
              History,
              "For successors",
              "Read the handover and see which promises still need someone to act on them.",
            ],
          ].map(([I, n, p]) => (
            <article key={n}>
              <I />
              <h3>{n}</h3>
              <p>{p}</p>
            </article>
          ))}
        </div>
        <div className="privacy" id="privacy">
          <Lock />
          <div>
            <h3>A private room stays private.</h3>
            <p>
              Confirm consent before recording. Choose who can enter a meeting
              and how long to keep the evidence.
            </p>
          </div>
          <a href="#faq">
            See FAQs <ArrowRight />
          </a>
        </div>
      </section>
      <section className="split faq" id="faq">
        <div>
          <div className="eyebrow">04　 /　 FAQ</div>
          <h2>
            Good <em>questions.</em>
          </h2>
        </div>
        <div>
          {faqs.map(([title, p], i) => (
            <button
              className="phase"
              key={title}
              onClick={() => F(faq === i ? -1 : i)}
              aria-expanded={faq === i}
            >
              <span>
                {title}
                {i === faq && <p>{p}</p>}
              </span>
              {i === faq ? <Minus /> : <Plus />}
            </button>
          ))}
        </div>
      </section>
      <div className="sunset">
        <h2>
          Remember <em>what matters.</em>
        </h2>
        <button className="ink" onClick={start}>
          {guest ? "Explore the sample club" : "Create your workspace"}{" "}
          <ArrowRight />
        </button>
      </div>
      <footer>
        <Logo />
        <button className="plain" onClick={() => auth("offline")}>
          Offline notes
        </button>
        <a href="#privacy">Privacy</a>
        <a href="#top">
          Back to top <ArrowUp />
        </a>
      </footer>
    </div>
  );
}
