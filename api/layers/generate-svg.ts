import { GoogleGenAI, ImageTask, ThinkingLevel } from "@google/genai";

function getImageBetaClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      apiVersion: "v1beta",
      timeout: 300_000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export async function POST(request: Request) {
  const req = { body: (await request.json().catch(() => ({}))) as any };
  let status = 200;
  let payload: unknown;
  const res = {
    status(code: number) { status = code; return res; },
    json(body: unknown) { payload = body; },
  };

  await (async () => {
  try {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const businessName =
      typeof req.body?.businessName === "string" ? req.body.businessName.trim().slice(0, 120) : "";
    const accentColor =
      typeof req.body?.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(req.body.accentColor)
        ? req.body.accentColor
        : "#087b5a";
    const assetStyle =
      typeof req.body?.style === "string" ? req.body.style.trim().slice(0, 60) : "minimal editorial mark";
    const quality = req.body?.quality === "HIGH" ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

    if (!rawPrompt || rawPrompt.length > 1000) {
      res.status(400).json({
        error: "Please enter a short description (1–1000 characters) for your layered SVG graphic.",
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "AI layered SVG generation requires a billing-enabled Gemini API key. Please add one in Settings > Secrets, or customize the starter templates and uploaded SVG files directly in the editor.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    const composedPrompt = [
      `Design a crisp, scalable invoice brand graphic (${assetStyle}) organized into clearly named semantic <g> layers (for example: Background, Emblem, Accent, Typography) with clean vector paths and editable <text> elements.`,
      businessName ? `Include the business name text: "${businessName}".` : "",
      `Primary brand accent color: ${accentColor}. Keep background transparent or subtle and legible on crisp white invoice paper.`,
      `Creative brief: ${rawPrompt}`,
    ]
      .filter(Boolean)
      .join(" ");

    const imageBetaAi = getImageBetaClient();
    const response = await imageBetaAi.models.generateContent({
      model: "gemini-nano-banana-3",
      contents: {
        parts: [{ text: composedPrompt }],
      },
      config: {
        imageConfig: {
          task: ImageTask.SVG_LAYERING,
        },
        thinkingConfig: {
          thinkingLevel: quality,
        },
      },
    });

    let svgMarkup: string | null = null;
    let previewDataUrl: string | null = null;
    const notes: string[] = [];

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.thought) continue;
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? "";
        if (mime === "image/svg+xml" || mime.includes("svg")) {
          svgMarkup = Buffer.from(part.inlineData.data, "base64").toString("utf-8");
        } else if (mime.startsWith("image/")) {
          previewDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        }
      } else if (part.text) {
        notes.push(part.text);
      }
    }

    if (!svgMarkup) {
      res.status(502).json({
        error: "The model did not return an editable SVG layer payload. Try refining your prompt.",
        previewDataUrl,
        details: notes.join("\n").slice(0, 400),
      });
      return;
    }

    res.json({
      svgMarkup,
      previewDataUrl,
      model: "gemini-nano-banana-3",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const status =
      typeof (err as { status?: number })?.status === "number"
        ? (err as { status: number }).status
        : 500;

    if (status === 401 || status === 403 || message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID")) {
      res.status(403).json({
        error:
          "Your Gemini API key could not access Nano Banana 3 layered SVG generation. Check or select a billing-enabled API key in Settings > Secrets.",
      });
      return;
    }

    if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
      res.status(429).json({
        error:
          "Quota reached or a paid billing tier is required for Nano Banana 3 layered SVG generation. You can select a billing-enabled key in Settings > Secrets.",
      });
      return;
    }

    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: message || "Failed to generate layered SVG graphic.",
    });
  }
  })();

  return Response.json(payload, { status });
}
