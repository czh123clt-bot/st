import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// API route: check if API key is configured
app.get("/api/config", (req, res) => {
  const hasKey = !!process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "YOUR_OPENAI_API_KEY";
  res.json({
    hasApiKey: hasKey,
  });
});

// Helper to determine the target OpenAI-compatible endpoint URL
function getOpenAIEndpoint(userUrl?: string): string {
  let url = (userUrl || process.env.OPENAI_BASE_URL || "https://api.openai.com").trim();
  url = url.replace(/\/+$/, ""); // Remove trailing slashes
  if (url.endsWith("/images/generations")) {
    return url;
  }
  if (url.endsWith("/v1")) {
    return `${url}/images/generations`;
  }
  return `${url}/v1/images/generations`;
}

// API route: generate image via DALL-E
app.post("/api/generate", async (req, res) => {
  const { 
    prompt, 
    size = "1024x1024", 
    model = "dall-e-3", 
    quality = "standard", 
    style = "vivid", 
    mock = false,
    userApiKey,
    apiKey: clientApiKey,
    userApiUrl,
    baseUrl: clientBaseUrl
  } = req.body;

  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ error: "Prompt is required and must be a string." });
    return;
  }

  // Priority: Client-provided key -> Server env key
  const apiKey = (userApiKey || clientApiKey || process.env.OPENAI_API_KEY || "").trim();
  const rawBaseUrl = (userApiUrl || clientBaseUrl || process.env.OPENAI_BASE_URL || "").trim();
  const targetEndpoint = getOpenAIEndpoint(rawBaseUrl);

  const isKeyMissingOrPlaceholder = !apiKey || apiKey === "YOUR_OPENAI_API_KEY";

  // If mock mode is explicitly requested or API Key is missing, generate high-quality unsplash mock images
  if (mock || isKeyMissingOrPlaceholder) {
    console.log(`[Mock Mode] Generating image for prompt: "${prompt}", size: ${size}`);
    
    // Create a slight delay to simulate real network request
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Choose some beautiful Unsplash fallback query words based on prompt
    const keywords = prompt
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .split(/\s+/)
      .filter((word) => word.length > 3)
      .slice(0, 3)
      .join(",");

    const query = keywords || "abstract,art";
    
    // We generate a deterministic ID or random number for the mockup image
    const randomId = Math.floor(Math.random() * 1000);
    const imageUrl = `https://images.unsplash.com/photo-${randomId % 2 === 0 ? "1579783900882-c0d3dad7b119" : "1541701494587-cb58502866ab"}?auto=format&fit=crop&w=1200&q=80&q_prompt=${encodeURIComponent(query)}`;
    
    res.json({
      url: imageUrl,
      revised_prompt: `[MOCK GENERATOR] A stunning visual representation inspired by: ${prompt}. (未设置有效的 OpenAI API Key，当前使用免Key演示模式)`,
      isMock: true,
      apiKeyMissing: isKeyMissingOrPlaceholder
    });
    return;
  }

  // Map GPT Image models to DALL-E counterparts
  let actualModel = model || "dall-e-3";
  if (model === "gpt-image-2") actualModel = "dall-e-3";
  if (model === "gpt-image-1") actualModel = "dall-e-2";

  try {
    console.log(`[OpenAI API] Requesting ${targetEndpoint} with Model: ${actualModel} (Requested: ${model}), size: ${size}, quality: ${quality}, style: ${style}`);
    
    const requestBody: Record<string, any> = {
      model: actualModel,
      prompt,
      n: 1,
      size,
    };

    if (actualModel === "dall-e-3") {
      requestBody.quality = quality;
      requestBody.style = style;
    }

    const openaiResponse = await fetch(targetEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody),
    });

    const responseData = await openaiResponse.json();

    if (!openaiResponse.ok) {
      console.error("[OpenAI API Error]", responseData);
      const errorMessage = 
        responseData?.error?.message || 
        (typeof responseData?.error === "string" ? responseData.error : null) || 
        responseData?.message || 
        "OpenAI API 返回错误";

      res.status(openaiResponse.status || 400).json({
        error: `代理接口报错 (${openaiResponse.status}): ${errorMessage}`
      });
      return;
    }

    const generatedImage = responseData?.data?.[0];
    const imageUrl = generatedImage?.url || (generatedImage?.b64_json ? `data:image/png;base64,${generatedImage.b64_json}` : null);

    if (!generatedImage || !imageUrl) {
      res.status(500).json({ error: "接口响应成功，但未返回图片数据或 URL。" });
      return;
    }

    res.json({
      url: imageUrl,
      revised_prompt: generatedImage.revised_prompt || prompt,
      isMock: false,
    });
  } catch (error: any) {
    console.error("[Server Error calling OpenAI]", error);
    res.status(500).json({
      error: `请求生图接口引发网络或服务异常: ${error?.message || "未知错误"}`
    });
  }
});

// API 404 handler to prevent API routes from falling through to SPA HTML fallback
app.use("/api/*", (req, res) => {
  res.status(404).json({ error: `未找到 API 接口: ${req.originalUrl}` });
});

// Global API error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("[Express API Error]", err);
  if (req.path.startsWith("/api")) {
    res.status(500).json({ error: err?.message || "服务器内部错误" });
    return;
  }
  next(err);
});

// Mount Vite middleware for dev / Serve built client for prod
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
