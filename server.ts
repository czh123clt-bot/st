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
    apiKey: clientApiKey 
  } = req.body;

  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ error: "Prompt is required and must be a string." });
    return;
  }

  // Priority: Client-provided key -> Server env key
  const apiKey = (userApiKey || clientApiKey || process.env.OPENAI_API_KEY || "").trim();
  const isKeyMissingOrPlaceholder = !apiKey || apiKey === "YOUR_OPENAI_API_KEY";

  // If mock mode is explicitly requested or API Key is missing, generate high-quality unsplash mock images
  if (mock || isKeyMissingOrPlaceholder) {
    console.log(`[Mock Mode] Generating image for prompt: "${prompt}", size: ${size}`);
    
    // Create a slight delay to simulate real network request
    await new Promise((resolve) => setTimeout(resolve, 2000));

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
    // Unsplash Source / lorenflickr / picsum images are great for mockups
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
  const actualModel = model === "gpt-image-2" ? "dall-e-3" : model === "gpt-image-1" ? "dall-e-2" : model;

  try {
    console.log(`[OpenAI API] Generating image. Model: ${actualModel} (Requested: ${model}), size: ${size}, quality: ${quality}, style: ${style}`);
    const openaiResponse = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: actualModel,
        prompt,
        n: 1,
        size,
        quality: actualModel === "dall-e-3" ? quality : undefined,
        style: actualModel === "dall-e-3" ? style : undefined,
      }),
    });

    const responseData = await openaiResponse.json();

    if (!openaiResponse.ok) {
      console.error("[OpenAI API Error]", responseData);
      const errorMessage = responseData?.error?.message || "OpenAI API returned an error.";
      console.log(`[Auto-Fallback] OpenAI request failed: "${errorMessage}". Falling back to mock image.`);
      
      const randomId = Math.floor(Math.random() * 1000);
      const keywords = prompt
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .split(/\s+/)
        .filter((word) => word.length > 3)
        .slice(0, 3)
        .join(",");
      const query = keywords || "creative,art";
      const imageUrl = `https://images.unsplash.com/photo-${randomId % 2 === 0 ? "1579783900882-c0d3dad7b119" : "1541701494587-cb58502866ab"}?auto=format&fit=crop&w=1200&q=80&q_prompt=${encodeURIComponent(query)}`;

      res.json({
        url: imageUrl,
        revised_prompt: `[自动降级] OpenAI 密钥无效或报错 ("${errorMessage}")。已降级生成测试占位图：${prompt}`,
        isMock: true,
        apiKeyError: true,
        errorMessage: errorMessage
      });
      return;
    }

    const generatedImage = responseData?.data?.[0];
    if (!generatedImage || !generatedImage.url) {
      res.status(500).json({ error: "Failed to retrieve generated image URL from OpenAI response." });
      return;
    }

    res.json({
      url: generatedImage.url,
      revised_prompt: generatedImage.revised_prompt || prompt,
      isMock: false,
    });
  } catch (error: any) {
    console.error("[Server Error calling OpenAI]", error);
    const errorMessage = error?.message || "An internal server error occurred while contacting OpenAI.";
    const randomId = Math.floor(Math.random() * 1000);
    const keywords = prompt
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .split(/\s+/)
      .filter((word) => word.length > 3)
      .slice(0, 3)
      .join(",");
    const query = keywords || "creative,art";
    const imageUrl = `https://images.unsplash.com/photo-${randomId % 2 === 0 ? "1579783900882-c0d3dad7b119" : "1541701494587-cb58502866ab"}?auto=format&fit=crop&w=1200&q=80&q_prompt=${encodeURIComponent(query)}`;

    res.json({
      url: imageUrl,
      revised_prompt: `[自动降级] 网络或服务器错误 ("${errorMessage}")。已降级生成测试占位图：${prompt}`,
      isMock: true,
      apiKeyError: true,
      errorMessage: errorMessage
    });
  }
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
