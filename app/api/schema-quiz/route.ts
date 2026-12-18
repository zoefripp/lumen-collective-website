import { NextResponse } from "next/server";
import { getMailConfig, sendMailText } from "@/lib/mail";
import { checkRateLimit } from "@/lib/rate-limit";
import { ALL_SCHEMAS, highlightedSchemas, schemaResults, SCHEMA_DOMAINS, statementId } from "@/lib/tools/forms/schema-shared";
import { REFLECTIONS } from "@/lib/schema-quiz-client";

// Emails a client's Schema Quiz answers to the practice mailbox. The recipient
// is fixed by environment variable. Scores are worked out here from the raw
// answers, so the email can't be filled with anything else.

export const runtime = "nodejs";

const BAND_LABEL = { strong: "Strong pattern", some: "Shows up sometimes", low: "Less of a pattern" } as const;

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const config = getMailConfig();
  if (!config) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`schema-quiz:${ip}`, 3)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ ok: true }); // honeypot

  const name = str(body.name, 120);
  if (!name) return NextResponse.json({ error: "missing_name" }, { status: 400 });

  const raw = typeof body.answers === "object" && body.answers ? (body.answers as Record<string, unknown>) : {};
  const answers: Record<string, number> = {};
  for (const schema of ALL_SCHEMAS) {
    for (const index of [0, 1]) {
      const id = statementId(schema.id, index);
      const value = raw[id];
      if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5) answers[id] = value;
    }
  }
  if (!Object.keys(answers).length) return NextResponse.json({ error: "no_answers" }, { status: 400 });

  const reflections = typeof body.reflections === "object" && body.reflections ? (body.reflections as Record<string, unknown>) : {};

  const results = schemaResults(answers);
  const ranked = [...results].sort((a, b) => b.score - a.score);
  const highlighted = highlightedSchemas(results);
  const answered = Object.keys(answers).length;

  const lines: string[] = [
    `${name} has completed the Schema Quiz.`,
    `Answered ${answered} of 36 statements (${results.length} of 18 schemas scored).`,
    "",
    "RESULTS (each scores 2 to 10)",
    ...ranked.map((item) => `${String(item.score).padStart(2)}  ${item.schema.name} (${item.schema.formal}) - ${BAND_LABEL[item.band]}`),
    "",
    highlighted.some((item) => item.band !== "low") ? "STRONGEST PATTERNS" : "HIGHEST SCORES",
    ...highlighted.flatMap((item) => [
      `${item.schema.name} (${item.schema.formal}), ${item.score}/10`,
      `  ${item.schema.meaning}`,
    ]),
  ];

  const written = REFLECTIONS.map((item) => ({ label: item.label, text: str(reflections[item.id], 3000) })).filter((item) => item.text);
  lines.push("", "THEIR REFLECTIONS");
  if (written.length) {
    for (const item of written) lines.push(item.label, item.text, "");
  } else {
    lines.push("None written.", "");
  }

  lines.push("ALL ANSWERS (1 = not at all like me, 5 = very like me)");
  for (const domain of SCHEMA_DOMAINS) {
    lines.push("", domain.name.toUpperCase());
    for (const schema of domain.schemas) {
      schema.statements.forEach((statement, index) => {
        const value = answers[statementId(schema.id, index)];
        lines.push(`${value ?? "-"}  ${statement}`);
      });
    }
  }
  lines.push("", "---", "Sent from the client Schema Quiz on lumencollective.com.au. A reflection tool, not a diagnosis.");

  const result = await sendMailText(config, `Schema Quiz results: ${name}`, lines.join("\n"));
  if (result === "ok") return NextResponse.json({ ok: true });
  console.error("api/schema-quiz:", result);
  return NextResponse.json({ error: result }, { status: 502 });
}
