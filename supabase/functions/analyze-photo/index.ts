// Supabase Edge Function: analyze-photo
// Gemini で写真解析（属性・スタイル）とモンスター卵画像生成
// Deno ランタイム

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const ELEMENTS = ["FIRE", "WATER", "FOREST", "LIGHT", "SHADOW"] as const;
const STYLES = ["COOL", "CUTE", "MYSTICAL"] as const;

type Element = (typeof ELEMENTS)[number];
type Style = (typeof STYLES)[number];

interface AnalyzeResponse {
  element: Element;
  style: Style;
  generatedImage: string | null; // base64 data URL or null
}

function parseElement(s: string): Element {
  const u = s?.toUpperCase().trim();
  if (ELEMENTS.includes(u as Element)) return u as Element;
  return "FIRE";
}

function parseStyle(s: string): Style {
  const u = s?.toUpperCase().trim();
  if (STYLES.includes(u as Style)) return u as Style;
  return "COOL";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GOOGLE_GEMINI_API_KEY");
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY not configured" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  let body: { imageUrl?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  const imageUrl = body?.imageUrl?.trim();
  if (!imageUrl) {
    return new Response(
      JSON.stringify({ error: "imageUrl is required" }),
      { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  let imageBase64: string;
  let mimeType = "image/jpeg";
  try {
    const imgRes = await fetch(imageUrl, { redirect: "follow" });
    if (!imgRes.ok) throw new Error(`Image fetch failed: ${imgRes.status}`);
    const blob = await imgRes.blob();
    const buf = await blob.arrayBuffer();
    imageBase64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    const type = blob.type?.toLowerCase();
    if (type?.startsWith("image/png")) mimeType = "image/png";
    else if (type?.startsWith("image/webp")) mimeType = "image/webp";
  } catch (e) {
    console.error(e);
    return new Response(
      JSON.stringify({ error: "Failed to fetch or encode image" }),
      { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  const analysisPrompt = `You are a game AI. Analyze this photo and determine:
1. Element: exactly one of FIRE, WATER, FOREST, LIGHT, SHADOW (based on colors, mood, setting).
2. Style: exactly one of COOL, CUTE, MYSTICAL (visual vibe: cool=sharp/cyberpunk, cute=soft/pastel, mystical=ethereal/glowing).

Reply with ONLY a single line of valid JSON, no other text:
{"element":"FIRE","style":"COOL"}`;

  // Step 1: Analysis with a model that supports image input (gemini-2.0-flash or similar)
  const analysisPayload = {
    contents: [
      {
        role: "user",
        parts: [
          { text: analysisPrompt },
          { inline_data: { mime_type: mimeType, data: imageBase64 } },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 256,
    },
  };

  let element: Element = "FIRE";
  let style: Style = "COOL";

  try {
    const analysisRes = await fetch(
      `${GEMINI_API_BASE}/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(analysisPayload),
      }
    );
    if (!analysisRes.ok) {
      const errText = await analysisRes.text();
      console.error("Gemini analysis error:", analysisRes.status, errText);
      throw new Error(`Gemini analysis failed: ${analysisRes.status}`);
    }
    const analysisData = await analysisRes.json();
    const textPart = analysisData?.candidates?.[0]?.content?.parts?.find((p: { text?: string }) => p.text);
    const text = textPart?.text?.trim() ?? "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { element?: string; style?: string };
      element = parseElement(parsed.element ?? "FIRE");
      style = parseStyle(parsed.style ?? "COOL");
    }
  } catch (e) {
    console.error("Analysis step error:", e);
    // Continue with defaults
  }

  // Step 2: Image generation (Gemini image model: gemini-2.5-flash-image)
  let generatedImage: string | null = null;
  const imageGenPrompt = `Generate a single creative "monster egg" image for a game. Style: ${style} (${style === "COOL" ? "sharp, cyberpunk vibe" : style === "CUTE" ? "round, soft, pastel" : "ethereal, glowing"}). Element theme: ${element}. The egg should look like it could hatch into a ${element}-type creature. No text in the image.`;

  try {
    const imagePayload = {
      contents: [
        {
          role: "user",
          parts: [
            { text: imageGenPrompt },
            { inline_data: { mime_type: mimeType, data: imageBase64 } },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        responseMimeType: "image/png",
      },
    };
    const imageRes = await fetch(
      `${GEMINI_API_BASE}/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(imagePayload),
      }
    );

    if (imageRes.ok) {
      const imageData = await imageRes.json();
      const parts = imageData?.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inline_data?.data) {
          generatedImage = part.inline_data.data;
          break;
        }
      }
    }
  } catch (e) {
    console.error("Image generation step error:", e);
  }

  const response: AnalyzeResponse = {
    element,
    style,
    generatedImage,
  };

  return new Response(JSON.stringify(response), {
    status: 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
});
