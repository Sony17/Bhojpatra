import { requireRole } from "@/lib/auth";
import { parseEmailList, type TestDataSettings } from "@/lib/testData";
import {
  buildCurrentTestIndex,
  readTestDataSettings,
  writeTestDataSettings,
} from "@/lib/testDataServer";

export const dynamic = "force-dynamic";

/** The lists + which accounts the rules count as test right now — exactly
 *  what the header's Test view shows and the Prod view leaves out. */
async function snapshot(settings: TestDataSettings) {
  const index = await buildCurrentTestIndex(settings);
  return {
    settings,
    counts: index.counts,
    accounts: index.accounts
      .slice()
      .sort((a, b) => a.email.localeCompare(b.email))
      .slice(0, 500),
  };
}

// GET /api/admin/test-data → { settings, counts, accounts } (admin only)
export async function GET() {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  try {
    return Response.json(await snapshot(await readTestDataSettings()));
  } catch (err) {
    console.error("Failed to read test-data settings", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

// POST /api/admin/test-data { extraEmails?, keepEmails? }
// Edits which accounts count as test. Nothing is ever deleted.
export async function POST(request: Request) {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const current = await readTestDataSettings();
    const next: TestDataSettings = {
      extraEmails:
        body.extraEmails !== undefined ? parseEmailList(body.extraEmails) : current.extraEmails,
      keepEmails:
        body.keepEmails !== undefined ? parseEmailList(body.keepEmails) : current.keepEmails,
      updatedAt: new Date().toISOString(),
      updatedBy: guard.email,
    };
    await writeTestDataSettings(next);
    return Response.json({ ok: true, ...(await snapshot(next)) });
  } catch (err) {
    console.error("Failed to save test-data settings", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
