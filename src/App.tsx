import React, { useState, useEffect } from "react";
import { CanvasNode, AspectRatio, CanvasState } from "./types";
import Canvas from "./components/Canvas";
import ControlPanel from "./components/ControlPanel";
import { Sparkles, Trash2, StickyNote, HelpCircle, AlertCircle, CheckCircle } from "lucide-react";

// Local storage key names
const STORAGE_NODES_KEY = "infinite-canvas-ai-painter-nodes";
const STORAGE_VIEW_KEY = "infinite-canvas-ai-painter-view";

// Initial nodes to give users a beautiful onboarding experience
const INITIAL_NODES: CanvasNode[] = [
  {
    id: "welcome-note",
    type: "text",
    x: -300,
    y: -200,
    width: 280,
    height: 250,
    prompt: "✨ 欢迎来到【灵感画布生图仪】！\n\n这是一个可以无限缩放、平移和自由组织的AI创意看板。每一张灵感图片都可以单独挪动排版：\n\n💡 快捷操作：\n1. 缩放画布: 使用鼠标滚轮或右下角控件。\n2. 平移画布: 按住 Space (空格) 键并用鼠标拖拽。\n3. 拖拽卡片: 选中卡片，点住头部进行拖拽。\n4. 双击画布: 可以在任意空白位置快速创建一个新的灵感便签！",
    ratio: "1:1",
    createdAt: Date.now(),
    model: "dall-e-3",
  },
  {
    id: "sample-image-1",
    type: "image",
    x: 40,
    y: -200,
    width: 320,
    height: 480,
    prompt: "A gorgeous cybernetic butterfly glowing under digital rain, macro photography, high detail, vibrant colors",
    revisedPrompt: "Macro photograph of a single magnificent cybernetic butterfly with intricate metallic wings embedded with tiny glowing blue circuitry. It is resting on a wet cyber-lotus flower as rain droplets fall through colorful neon lights, reflecting futuristic turquoise and pink tones. Volumetric lighting and fine-grained reflections.",
    url: "https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=800&q=80",
    ratio: "1:1",
    createdAt: Date.now() - 1000 * 60 * 30, // 30 mins ago
    model: "dall-e-3",
    isMock: true
  }
];

export default function App() {
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [styleRefId, setStyleRefId] = useState<string | null>(null);
  const [subjectRefId, setSubjectRefId] = useState<string | null>(null);

  // Load state from local storage on mount
  useEffect(() => {
    // Center the initial view based on screen size
    const initialPanX = window.innerWidth / 2 - 200;
    const initialPanY = window.innerHeight / 2 - 150;

    const savedNodes = localStorage.getItem(STORAGE_NODES_KEY);
    const savedView = localStorage.getItem(STORAGE_VIEW_KEY);

    if (savedNodes) {
      try {
        setNodes(JSON.parse(savedNodes));
      } catch (e) {
        setNodes(INITIAL_NODES);
      }
    } else {
      setNodes(INITIAL_NODES);
    }

    if (savedView) {
      try {
        const viewState: CanvasState = JSON.parse(savedView);
        setZoom(viewState.zoom);
        setPanX(viewState.panX);
        setPanY(viewState.panY);
      } catch (e) {
        setZoom(1);
        setPanX(initialPanX);
        setPanY(initialPanY);
      }
    } else {
      setZoom(1);
      setPanX(initialPanX);
      setPanY(initialPanY);
    }
  }, []);

  // Save state to local storage when changed
  useEffect(() => {
    if (nodes.length > 0) {
      localStorage.setItem(STORAGE_NODES_KEY, JSON.stringify(nodes));
    } else {
      localStorage.removeItem(STORAGE_NODES_KEY);
    }
  }, [nodes]);

  useEffect(() => {
    const viewState: CanvasState = { zoom, panX, panY };
    localStorage.setItem(STORAGE_VIEW_KEY, JSON.stringify(viewState));
  }, [zoom, panX, panY]);

  // Global paste handler to support copying and pasting images onto the canvas
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf("image") !== -1) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            
            const reader = new FileReader();
            reader.onload = (event) => {
              const dataUrl = event.target?.result as string;
              
              // Find center of current viewport to place the pasted image
              const width = 300;
              const height = 300;
              const coords = getViewportCenterCanvasCoords(width, height);
              
              const newNode: CanvasNode = {
                id: `pasted-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                type: "image",
                x: coords.x,
                y: coords.y,
                width,
                height,
                prompt: `Pasted Image (${file.name || "Clipboard"})`,
                url: dataUrl,
                ratio: "1:1",
                createdAt: Date.now(),
                model: "gpt-image-2",
                isMock: false,
              };
              
              setNodes((prev) => [...prev, newNode]);
              setActiveNodeId(newNode.id);
              showToast("已成功从剪贴板粘贴并插入图片卡片！", "success");
            };
            reader.readAsDataURL(file);
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, [zoom, panX, panY]);

  // Toast notifier helper
  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Node position helper to spawn cards inside the center of the current viewport
  const getViewportCenterCanvasCoords = (width: number, height: number) => {
    const cx = (window.innerWidth / 2 - panX) / zoom;
    const cy = (window.innerHeight / 2 - panY) / zoom;
    return {
      x: Math.round((cx - width / 2) / 4) * 4,
      y: Math.round((cy - height / 2) / 4) * 4,
    };
  };

  // Handle actual generation call
  const handleGenerate = async (config: {
    prompt: string;
    ratio: AspectRatio;
    model: "gpt-image-2" | "gpt-image-1" | "dall-e-3" | "dall-e-2";
    quality: "standard" | "hd";
    style: "vivid" | "natural";
    useMock: boolean;
    userApiKey?: string;
  }) => {
    if (isGenerating) return;
    setIsGenerating(true);

    const tempNodeId = `generating-${Date.now()}`;
    const cardWidth = 320;
    const cardHeight = 
      config.ratio === "9:16" ? 440 : 
      config.ratio === "3:4" ? 420 : 
      config.ratio === "16:9" ? 220 : 320;
    
    // Spawn loading card in center of screen
    const spawnCoords = getViewportCenterCanvasCoords(cardWidth, cardHeight);

    const loadingNode: CanvasNode = {
      id: tempNodeId,
      type: "loading",
      x: spawnCoords.x,
      y: spawnCoords.y,
      width: cardWidth,
      height: cardHeight,
      prompt: config.prompt,
      ratio: config.ratio,
      createdAt: Date.now(),
      model: config.model,
      quality: config.quality,
      style: config.style,
    };

    setNodes((prev) => [...prev, loadingNode]);
    setActiveNodeId(tempNodeId);

    // Map ratios to actual DALL-E sizes (DALL-E 3 specific dimensions)
    let dallESize = "1024x1024";
    if (config.model === "dall-e-3" || config.model === "gpt-image-2") {
      if (config.ratio === "16:9") {
        dallESize = "1792x1024";
      } else if (config.ratio === "9:16") {
        dallESize = "1024x1792";
      }
    }

    // Build the dynamic final prompt using active references
    let finalPrompt = config.prompt;
    const styleNode = styleRefId ? nodes.find((n) => n.id === styleRefId) : null;
    const subjectNode = subjectRefId ? nodes.find((n) => n.id === subjectRefId) : null;

    if (styleNode || subjectNode) {
      const parts: string[] = [];
      if (styleNode) {
        parts.push(`Reference Style: "${styleNode.prompt}"`);
      }
      if (subjectNode) {
        parts.push(`Reference Subject/Layout: "${subjectNode.prompt}"`);
      }
      finalPrompt += ` (Generate this new image by incorporating these artistic guidelines from the canvas references: ${parts.join(" and ")}. Blend them into a single cohesive, professionally designed result.)`;
    }

    // Get user custom API Key & Base URL if present
    const effectiveUserApiKey = config.userApiKey || localStorage.getItem("openai_user_api_key") || undefined;
    const effectiveUserApiUrl = (config as any).userApiUrl || localStorage.getItem("openai_user_api_url") || undefined;

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: finalPrompt,
          size: dallESize,
          model: config.model,
          quality: config.quality,
          style: config.style,
          mock: config.useMock,
          userApiKey: effectiveUserApiKey,
          userApiUrl: effectiveUserApiUrl,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      let data: any = {};
      
      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch (jsonErr) {
          throw new Error("服务器返回数据格式不正确，解析失败。");
        }
      } else {
        const text = await res.text();
        console.error("[API Response Non-JSON]", text);
        throw new Error(`服务器响应异常 (${res.status})，未返回 JSON。请重试或检查服务状态。`);
      }

      if (!res.ok) {
        throw new Error(data.error || "生成失败，请重试");
      }

      // Replace loading node with actual generated image node
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id === tempNodeId) {
            return {
              ...n,
              id: `node-${Date.now()}`,
              type: "image",
              url: data.url,
              revisedPrompt: data.revised_prompt,
              isMock: data.isMock,
              createdAt: Date.now(),
            };
          }
          return n;
        })
      );

      if (data.apiKeyError) {
        showToast(`API Key 校验未通过，已自动降级为演示卡片：${data.errorMessage || "请检查密钥"}`, "error");
      } else if (data.isMock) {
        showToast("已启用免Key演示卡片，欢迎继续创作体验！", "info");
      } else {
        showToast("图像成功生成，已添加到画布中！", "success");
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "请求服务器出错，请检查接口配置或网络。", "error");
      // Remove loading node on failure
      setNodes((prev) => prev.filter((n) => n.id !== tempNodeId));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateNode = (id: string, updates: Partial<CanvasNode>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...updates } : n))
    );
  };

  const handleDeleteNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    if (activeNodeId === id) {
      setActiveNodeId(null);
    }
    if (styleRefId === id) {
      setStyleRefId(null);
    }
    if (subjectRefId === id) {
      setSubjectRefId(null);
    }
    showToast("卡片已成功移除", "info");
  };

  const handleAddTextNode = (x: number, y: number) => {
    const textNodeId = `note-${Date.now()}`;
    const newNode: CanvasNode = {
      id: textNodeId,
      type: "text",
      x,
      y,
      width: 250,
      height: 200,
      prompt: "",
      ratio: "1:1",
      createdAt: Date.now(),
      model: "gpt-image-2",
    };
    setNodes((prev) => [...prev, newNode]);
    setActiveNodeId(textNodeId);
    showToast("双击处已创建新便签卡片", "success");
  };

  const handleAddTextNodeAtCenter = () => {
    const coords = getViewportCenterCanvasCoords(250, 200);
    handleAddTextNode(coords.x, coords.y);
  };

  const handleClearCanvas = () => {
    if (window.confirm("确定要清空灵感画布上的所有元素吗？此操作无法撤销。")) {
      setNodes([]);
      setActiveNodeId(null);
      showToast("灵感画布已全部清空", "info");
    }
  };

  // Convert a nearby text node into prompt and trigger generation
  const handleGenerateAtPosition = (x: number, y: number) => {
    // Find closest text node or use active text node text
    const activeNode = nodes.find(n => n.id === activeNodeId);
    if (activeNode && activeNode.type === "text" && activeNode.prompt.trim()) {
      handleGenerate({
        prompt: activeNode.prompt.trim(),
        ratio: "1:1",
        model: "gpt-image-2",
        quality: "standard",
        style: "vivid",
        useMock: false // Will fallback inside generator anyway if API key is empty
      });
    } else {
      showToast("请先在便签卡片里写下一些文字创意！", "info");
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#050505] text-slate-100 font-sans">
      {/* Sidebar Control Panel */}
      <ControlPanel
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
        onClearCanvas={handleClearCanvas}
        onAddTextNodeAtCenter={handleAddTextNodeAtCenter}
        nodes={nodes}
        styleRefId={styleRefId}
        setStyleRefId={setStyleRefId}
        subjectRefId={subjectRefId}
        setSubjectRefId={setSubjectRefId}
      />

      {/* Main Canvas Area */}
      <div className="flex-1 h-full relative overflow-hidden">
        <Canvas
          nodes={nodes}
          onUpdateNode={handleUpdateNode}
          onDeleteNode={handleDeleteNode}
          activeNodeId={activeNodeId}
          onSelectNode={setActiveNodeId}
          zoom={zoom}
          setZoom={setZoom}
          panX={panX}
          setPanX={setPanX}
          panY={panY}
          setPanY={setPanY}
          onAddTextNode={handleAddTextNode}
          onGenerateAtPosition={handleGenerateAtPosition}
          styleRefId={styleRefId}
          setStyleRefId={setStyleRefId}
          subjectRefId={subjectRefId}
          setSubjectRefId={setSubjectRefId}
        />

        {/* Global Notifications system */}
        {toast && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-[#111114]/95 backdrop-blur border border-slate-800 px-4 py-3 rounded shadow-2xl z-50 flex items-center gap-2.5 animate-bounce-short">
            {toast.type === "success" && <CheckCircle className="w-4 h-4 text-emerald-400" />}
            {toast.type === "error" && <AlertCircle className="w-4 h-4 text-rose-400" />}
            {toast.type === "info" && <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />}
            <span className="text-[11px] font-bold tracking-wide text-slate-200">{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
