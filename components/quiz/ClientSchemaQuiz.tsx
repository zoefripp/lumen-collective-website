"use client";
import { useEffect, useState } from "react";
import SchemaResults from "@/components/tools/SchemaResults";
import { schemaQuiz } from "@/lib/tools/forms/schema-quiz";
import { SCHEMA_DOMAINS, statementId } from "@/lib/tools/forms/schema-shared";
import { REFLECTIONS, type ReflectionId } from "@/lib/schema-quiz-client";
import type { SchemaResultsField } from "@/lib/tools/types";

// The client's own copy of the Schema Quiz: the same statements and results as
// the staff version, without coaching prompts. Answers are kept on this device
// until they are sent, so closing the page doesn't lose them.

const STORAGE_KEY = "lc_schema_quiz_v1";
const TOTAL = SCHEMA_DOMAINS.reduce((sum, domain) => sum + domain.schemas.length * 2, 0);
const RESULTS_FIELD: SchemaResultsField = { id: "results", type: "schemaResults", label: "How each pattern scored" };

// Steps: 0 = welcome, 1..5 = domains, 6 = results and reflections, 7 = sent.
const RESULTS_STEP = SCHEMA_DOMAINS.length + 1;
const SENT_STEP = RESULTS_STEP + 1;

type Saved = {
  name: string;
  answers: Record<string, number>;
  reflections: Partial<Record<ReflectionId, string>>;
  step: number;
};

const empty: Saved = { name: "", answers: {}, reflections: {}, step: 0 };

export default function ClientSchemaQuiz() {
  const [state, setState] = useState<Saved>(empty);
  const [loaded, setLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [honeypot, setHoneypot] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setState({ ...empty, ...JSON.parse(saved) });
    } catch {
      /* start fresh */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, loaded]);

  const { name, answers, reflections, step } = state;
  const answered = Object.keys(answers).length;
  const update = (patch: Partial<Saved>) => setState((current) => ({ ...current, ...patch }));
  const goTo = (next: number) => {
    update({ step: next });
    window.scrollTo({ top: 0 });
  };

  const send = async () => {
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/schema-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, answers, reflections, website: honeypot }),
      });
      if (!response.ok) throw new Error(String(response.status));
      goTo(SENT_STEP);
    } catch {
      setError("Sorry, that didn't send. Please check your internet connection and try again. Your answers are saved on this device.");
    } finally {
      setSending(false);
    }
  };

  const startAgain = () => {
    if (!window.confirm("Clear your answers and start again?")) return;
    localStorage.removeItem(STORAGE_KEY);
    setState(empty);
    window.scrollTo({ top: 0 });
  };

  if (!loaded) return null;

  const details = { participant: name, coach: "", date: new Date().toISOString().slice(0, 10) };

  return (
    <main className="max-w-3xl mx-auto px-5 py-8 pb-24 text-charcoal">
      {step > 0 && step < SENT_STEP && (
        <div className="mb-6">
          <div className="mb-1.5 flex justify-between text-sm text-muted">
            <span>{step <= SCHEMA_DOMAINS.length ? `Part ${step} of ${SCHEMA_DOMAINS.length}` : "Your results"}</span>
            <span>
              {answered} of {TOTAL} answered
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-200">
            <div className="h-2 rounded-full bg-teal transition-all" style={{ width: `${(answered / TOTAL) * 100}%` }} />
          </div>
        </div>
      )}

      {step === 0 && (
        <section>
          <h1 className="text-3xl font-semibold">Schema Quiz</h1>
          <p className="mt-4">
            Schemas are deep patterns of thinking and feeling about ourselves, other people and the world. They usually start
            in childhood or adolescence, often when some of our core emotional needs weren&rsquo;t met. They made sense at the
            time, and may have helped us cope, but later in life they can be set off by situations that feel similar, and they
            can feel like the absolute truth.
          </p>
          <p className="mt-3">Everyone has some schemas. Noticing them is the first step to responding differently.</p>
          <div className="mt-6 rounded-xl bg-white border border-gray-200 p-5">
            <h2 className="font-semibold">Before you start</h2>
            <ul className="mt-2 list-disc pl-5 space-y-1.5">
              <li>There are {TOTAL} short statements. It takes about 10 minutes.</li>
              <li>Go with your first answer, and think about how you are most of the time, not just today.</li>
              <li>Some statements might bring up difficult feelings. You can take a break or skip any you&rsquo;d rather not answer.</li>
              <li>Your answers save on this device as you go, so you can come back later.</li>
              <li>At the end you&rsquo;ll see your results, then send them to your coach so you can talk them through together.</li>
            </ul>
            <p className="mt-3 text-sm text-muted">
              This is a reflection tool written for our sessions. It isn&rsquo;t a clinical questionnaire or a diagnosis.
            </p>
          </div>
          <label className="mt-6 block">
            <span className="font-semibold">Your name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => update({ name: event.target.value })}
              autoComplete="name"
              className="mt-2 w-full rounded-xl border-2 border-gray-300 bg-white px-4 py-3 text-lg focus:border-teal focus:outline-none"
            />
          </label>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => goTo(1)}
            className="mt-6 w-full rounded-xl bg-teal px-6 py-4 text-lg font-semibold text-white disabled:opacity-40"
          >
            {answered ? "Continue" : "Start"}
          </button>
          {answered > 0 && (
            <button type="button" onClick={startAgain} className="mt-3 w-full py-2 text-sm text-muted underline">
              Clear my answers and start again
            </button>
          )}
        </section>
      )}

      {step >= 1 && step <= SCHEMA_DOMAINS.length && (() => {
        const domain = SCHEMA_DOMAINS[step - 1];
        const statements = domain.schemas.flatMap((schema) => schema.statements.map((label, index) => ({ id: statementId(schema.id, index), label })));
        return (
          <section>
            <h1 className="text-2xl font-semibold">{domain.name}</h1>
            <p className="mt-2 text-muted">How much is each statement like you? 1 is not at all, 5 is very much.</p>
            <div className="mt-6 flex flex-col gap-7">
              {statements.map(({ id, label }) => (
                <div key={id}>
                  <p className="mb-2.5 text-lg">{label}</p>
                  <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((value) => {
                      const selected = answers[id] === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            const next = { ...answers };
                            if (selected) delete next[id];
                            else next[id] = value;
                            update({ answers: next });
                          }}
                          className={`h-14 rounded-xl border-2 text-lg font-semibold transition-colors ${
                            selected ? "border-teal bg-teal text-white" : "border-gray-300 bg-white text-charcoal"
                          }`}
                        >
                          {value}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex justify-between text-sm text-muted">
                    <span>Not at all like me</span>
                    <span>Very like me</span>
                  </div>
                </div>
              ))}
            </div>
            <Nav onBack={() => goTo(step - 1)} onNext={() => goTo(step + 1)} nextLabel={step === SCHEMA_DOMAINS.length ? "See my results" : "Next"} />
          </section>
        );
      })()}

      {step === RESULTS_STEP && (
        <section>
          <h1 className="text-2xl font-semibold">My results</h1>
          <div className="mt-5">
            <SchemaResults field={RESULTS_FIELD} answers={answers} details={details} form={schemaQuiz} forClient />
          </div>

          <h2 className="mt-12 text-2xl font-semibold">Reflecting on my results</h2>
          <p className="mt-2 text-muted">Optional. A few words is plenty, and we can talk about it together.</p>
          <div className="mt-5 flex flex-col gap-5">
            {REFLECTIONS.map((item) => (
              <label key={item.id} className="block">
                <span className="font-semibold">{item.label}</span>
                <textarea
                  rows={3}
                  value={reflections[item.id] ?? ""}
                  onChange={(event) => update({ reflections: { ...reflections, [item.id]: event.target.value } })}
                  className="mt-2 w-full rounded-xl border-2 border-gray-300 bg-white px-4 py-3 focus:border-teal focus:outline-none"
                />
              </label>
            ))}
          </div>

          {/* Hidden from people; catches automated form spam. */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
            className="hidden"
          />

          <div className="mt-10 rounded-xl bg-white border border-gray-200 p-5">
            <h2 className="text-lg font-semibold">Send to my coach</h2>
            <p className="mt-1 text-muted">
              Your answers, results and reflections go to Lumen Collective by email, so we can go through them together.
              {answered < TOTAL && ` You've answered ${answered} of ${TOTAL} statements, and you can still send them.`}
            </p>
            {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
            <button
              type="button"
              onClick={send}
              disabled={sending || !answered || !name.trim()}
              className="mt-4 w-full rounded-xl bg-teal px-6 py-4 text-lg font-semibold text-white disabled:opacity-40"
            >
              {sending ? "Sending…" : "Send my answers"}
            </button>
          </div>
          <button type="button" onClick={() => goTo(SCHEMA_DOMAINS.length)} className="mt-4 w-full py-3 text-teal font-semibold">
            Back to the questions
          </button>
        </section>
      )}

      {step === SENT_STEP && (
        <section>
          <h1 className="text-3xl font-semibold">Thank you{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}</h1>
          <p className="mt-4 text-lg">
            Your answers have been sent. We&rsquo;ll go through your results together at our next session.
          </p>
          <p className="mt-3">
            If anything in the quiz brought up difficult feelings, be gentle with yourself. If you need to talk to someone now,
            you can call Lifeline on <a href="tel:131114" className="font-semibold text-teal underline">13 11 14</a>, any time.
          </p>
          <div className="mt-8">
            <SchemaResults field={RESULTS_FIELD} answers={answers} details={details} form={schemaQuiz} forClient />
          </div>
          <button type="button" onClick={startAgain} className="mt-8 w-full py-2 text-sm text-muted underline">
            Clear my answers from this device
          </button>
        </section>
      )}
    </main>
  );
}

function Nav({ onBack, onNext, nextLabel }: { onBack: () => void; onNext: () => void; nextLabel: string }) {
  return (
    <div className="mt-10 grid grid-cols-2 gap-3">
      <button type="button" onClick={onBack} className="rounded-xl border-2 border-teal px-6 py-4 font-semibold text-teal">
        Back
      </button>
      <button type="button" onClick={onNext} className="rounded-xl bg-teal px-6 py-4 font-semibold text-white">
        {nextLabel}
      </button>
    </div>
  );
}
