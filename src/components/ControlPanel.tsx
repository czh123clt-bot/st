import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Sparkles, 
  Settings2, 
  Layers, 
  HelpCircle, 
  Compass, 
  Eye, 
  EyeOff,
  Key,
  Trash2,
  Layout, 
  Activity, 
  Info,
  CheckCircle,
  AlertCircle,
  Cpu,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  FolderHeart,
  StickyNote
} from "lucide-react";
import { AspectRatio, CanvasNode } from "../types";

interface ControlPanelProps {
  onGenerate: (config: {
    prompt: string;
    ratio: AspectRatio;
    model: "gpt-image-2" | "gpt-image-1" | "dall-e-3" | "dall-e-2";
    quality: "standard" | "hd";
    style: "vivid" | "natural";
    useMock: boolean;
    userApiKey?: string;
  }) => void;
  isGenerating: boolean;
  onClearCanvas: () => void;
  onAddTextNodeAtCenter: () => void;
  nodes: CanvasNode[];
  styleRefId?: string | null;
  setStyleRefId?: (id: string | null) => void;
  subjectRefId?: string | null;
  setSubjectRefId?: (id: string | null) => void;
}

const PROMPT_SUGGESTIONS = [
  { text: "Cyberpunk neon street filled with digital rain and holograms, 8k resolution, futuristic vibe", label: "赛博朋克" },
  { text: "Enchanted glowing forest with floating fireflies, majestic old willow tree, digital painting, fantasy", label: "幻想奇境" },
  { text: "Cozy minimalist attic bedroom with skylight, warm autumn rain outside, soft ambient lighting, 3D render", label: "温暖小阁" },
  { text: "Surreal oil painting of a whale flying through cosmic stardust clouds, dreamlike fantasy style", label: "星空飞鲸" },
  { text: "Cute fluffy red panda sitting on a tree branch, Pixar style 3D character design, volumetric lighting", label: "超萌潮玩" },
  { text: "Traditional Chinese ink washing painting of mountains and water with modern abstract gold foil accents", label: "国潮写意" }
];

export default function ControlPanel({
  onGenerate,
  isGenerating,
  onClearCanvas,
  onAddTextNodeAtCenter,
  nodes,
  styleRefId = null,
  setStyleRefId,
  subjectRefId = null,
  setSubjectRefId
}: ControlPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState<AspectRatio>("1:1");
  const [model, setModel] = useState<"gpt-image-2" | "gpt-image-1" | "dall-e-3" | "dall-e-2">("gpt-image-2");
  const [quality, setQuality] = useState<"standard" | "hd">("standard");
  const [style, setStyle] = useState<"vivid" | "natural">("vivid");
  const [useMock, setUseMock] = useState(false);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [userApiKey, setUserApiKey] = useState<string>(() => {
    return localStorage.getItem("openai_user_api_key") || "";
  });
  const [showKey, setShowKey] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [checkingKey, setCheckingKey] = useState(false);

  // Check API configuration on load
  const checkApiKey = async () => {
    setCheckingKey(true);
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      setHasApiKey(data.hasApiKey);
      const savedKey = localStorage.getItem("openai_user_api_key") || "";
      if (!data.hasApiKey && !savedKey.trim()) {
        setUseMock(true); // Default to mock mode if key is missing
      } else if (savedKey.trim()) {
        setUseMock(false);
      }
    } catch (e) {
      console.error("Failed to fetch api config", e);
      setHasApiKey(false);
      if (!localStorage.getItem("openai_user_api_key")?.trim()) {
        setUseMock(true);
      }
    } finally {
      setCheckingKey(false);
    }
  };

  useEffect(() => {
    checkApiKey();
  }, []);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    onGenerate({
      prompt: prompt.trim(),
      ratio,
      model,
      quality,
      style,
      useMock,
      userApiKey: userApiKey.trim() || undefined
    });
  };

  const applySuggestion = (suggestionText: string) => {
    setPrompt(suggestionText);
  };

  return (
    <div className="relative h-full flex z-40">
      {/* Main Panel Content Container */}
      <motion.div
        animate={{ width: isCollapsed ? 0 : 380, opacity: isCollapsed ? 0 : 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="h-full bg-[#111114] border-r border-slate-800 shadow-2xl flex flex-col overflow-hidden w-[380px]"
      >
        {/* Header Branding */}
        <div className="p-5 border-b border-slate-800 bg-[#111114] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white uppercase flex items-center gap-1.5 font-display">
                DREAM CANVAS AI
              </h1>
              <p className="text-[10px] font-mono text-indigo-400 tracking-wider">WORKSPACE EDITOR</p>
            </div>
          </div>
          <span className="text-[10px] bg-indigo-950/40 text-indigo-400 border border-indigo-800/40 px-2 py-0.5 rounded font-mono font-semibold uppercase">
            v1.1
          </span>
        </div>

        {/* Inner Scroll Container */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* API Key Connection Alert & Banner */}
          <div className="rounded-lg bg-[#1A1A1E] border border-slate-800 p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {checkingKey ? (
                  <RefreshCw className="w-3.5 h-3.5 text-slate-400 animate-spin" />
                ) : userApiKey.trim() ? (
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                ) : hasApiKey ? (
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                ) : (
                  <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                )}
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">API 状态:</span>
                <span className={`text-[10px] font-mono tracking-wider font-bold ${userApiKey.trim() || hasApiKey ? "text-emerald-400" : "text-amber-400"}`}>
                  {checkingKey ? "检查中..." : userApiKey.trim() ? "自定义Key已就绪" : hasApiKey ? "服务端Key已连通" : "演示模式"}
                </span>
              </div>
              <button 
                type="button"
                onClick={checkApiKey} 
                className="text-[10px] font-mono text-indigo-400 hover:text-indigo-300 flex items-center gap-0.5"
                title="刷新状态"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                刷新
              </button>
            </div>

            {/* Custom User API Key Input Box */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                <span className="flex items-center gap-1">
                  <Key className="w-3 h-3 text-indigo-400" />
                  网页端 OpenAI API Key:
                </span>
                {userApiKey.trim() && (
                  <span className="text-emerald-400 text-[9px] font-mono font-semibold">
                    ✓ 已保存
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  type={showKey ? "text" : "password"}
                  value={userApiKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUserApiKey(val);
                    localStorage.setItem("openai_user_api_key", val.trim());
                    if (val.trim()) {
                      setUseMock(false);
                    }
                  }}
                  placeholder="sk-proj-... 或 sk-..."
                  className="w-full bg-[#0A0A0C] border border-slate-700 rounded-md py-1.5 pl-2.5 pr-16 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <div className="absolute right-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="text-slate-400 hover:text-slate-200 p-1 rounded hover:bg-slate-800 transition-colors"
                    title={showKey ? "隐藏 Key" : "显示 Key"}
                  >
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  {userApiKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserApiKey("");
                        localStorage.removeItem("openai_user_api_key");
                      }}
                      className="text-slate-500 hover:text-rose-400 p-1 rounded hover:bg-slate-800 transition-colors"
                      title="清除本地 Key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-slate-500 leading-tight">
                在网页部署后可直接在此粘贴 OpenAI API Key 生图。Key 仅保存在您的当前浏览器本地。
              </p>
            </div>

            {/* Toggle demo mode manually */}
            <label className="flex items-center gap-2 pt-2 cursor-pointer select-none border-t border-slate-800/50">
              <input 
                type="checkbox" 
                checked={useMock} 
                onChange={(e) => setUseMock(e.target.checked)}
                className="rounded border-slate-700 bg-[#0A0A0B] text-indigo-600 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5"
              />
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                强制启用免Key演示渲染模式 (Demo Mode)
              </span>
            </label>
          </div>

          {/* Form Settings */}
          <form onSubmit={handleFormSubmit} className="space-y-5">
            {/* Prompt Text Input */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                1. Creative Prompt (创意提示词)
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="想要一幅怎样的图画？例如：赛博朋克风的街道，下着数码光雨..."
                rows={4}
                required
                className="w-full h-32 bg-[#1A1A1E] border border-slate-700 rounded-lg p-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors resize-none leading-relaxed"
              />
            </div>

            {/* Canvas Reference Image Selector */}
            {(() => {
              const imageNodes = nodes.filter((n) => n.type === "image");
              if (imageNodes.length === 0) return null;
              return (
                <div className="space-y-2.5 bg-[#141418] border border-slate-800 p-3 rounded-lg">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                      🔗 Reference Canvas Images (引用画布中的图片)
                    </label>
                    <span className="text-[9px] bg-indigo-950/40 border border-indigo-900/40 text-indigo-400 px-1.5 py-0.5 rounded font-bold">
                      多图联动
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    选择画布上的图片卡片来作为新图的风格或内容灵感来源：
                  </p>

                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {imageNodes.map((node) => {
                      const isStyleRef = styleRefId === node.id;
                      const isSubjectRef = subjectRefId === node.id;

                      return (
                        <div 
                          key={node.id} 
                          className={`group/ref relative bg-slate-950 border rounded-lg overflow-hidden flex flex-col p-1.5 transition-all ${
                            isStyleRef || isSubjectRef 
                              ? "border-indigo-500 bg-indigo-955/5" 
                              : "border-slate-800 hover:border-slate-700"
                          }`}
                        >
                          {/* Miniature Thumbnail */}
                          <div className="relative aspect-video w-full overflow-hidden rounded bg-slate-900">
                            <img 
                              src={node.url} 
                              alt="thumbnail" 
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/ref:opacity-100 transition-opacity flex items-center justify-center">
                              <span className="text-[8px] text-white bg-slate-900/90 px-1 py-0.5 rounded truncate max-w-[90%] font-mono">
                                {node.prompt}
                              </span>
                            </div>
                          </div>

                          {/* Quick Reference Toggle Buttons */}
                          <div className="flex gap-1 mt-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (setStyleRefId) {
                                  setStyleRefId(isStyleRef ? null : node.id);
                                }
                              }}
                              className={`flex-1 text-[9px] font-bold py-1 px-0.5 rounded transition-all text-center flex items-center justify-center gap-0.5 ${
                                isStyleRef 
                                  ? "bg-indigo-600 text-white shadow" 
                                  : "bg-slate-900 text-slate-400 hover:text-slate-200"
                              }`}
                              title="设置该图为风格参考"
                            >
                              <span>🎨 风格</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (setSubjectRefId) {
                                  setSubjectRefId(isSubjectRef ? null : node.id);
                                }
                              }}
                              className={`flex-1 text-[9px] font-bold py-1 px-0.5 rounded transition-all text-center flex items-center justify-center gap-0.5 ${
                                isSubjectRef 
                                  ? "bg-indigo-600 text-white shadow" 
                                  : "bg-slate-900 text-slate-400 hover:text-slate-200"
                              }`}
                              title="设置该图为内容主旨参考"
                            >
                              <span>🎯 内容</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Clear selections if any exist */}
                  {(styleRefId || subjectRefId) && (
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/50 text-[10px]">
                      <span className="text-slate-400 font-medium flex items-center gap-1">
                        已激活：
                        {styleRefId && <span className="text-indigo-400">🎨 风格</span>}
                        {styleRefId && subjectRefId && <span className="text-slate-600">&</span>}
                        {subjectRefId && <span className="text-indigo-400">🎯 内容</span>}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (setStyleRefId) setStyleRefId(null);
                          if (setSubjectRefId) setSubjectRefId(null);
                        }}
                        className="text-indigo-400 hover:text-indigo-300 font-bold hover:underline"
                      >
                        清除所有引用
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Prompt Helper Tags */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                快速应用灵感标签:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PROMPT_SUGGESTIONS.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applySuggestion(s.text)}
                    className="text-[10px] bg-[#1A1A1E] border border-slate-800 hover:border-indigo-500/50 text-slate-400 hover:text-indigo-400 px-2 py-1 rounded transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                2. Aspect Ratio (画面宽高比)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(["1:1", "16:9", "9:16", "4:3", "3:4"] as AspectRatio[]).map((r) => {
                  const isSelected = ratio === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRatio(r)}
                      className={`flex flex-col items-center justify-center p-1.5 rounded-lg border-2 transition-all ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-600/10 text-indigo-400"
                          : "border-slate-800 bg-transparent hover:border-slate-700 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {/* Visual aspect representation box */}
                      <div className="flex items-center justify-center h-8 w-8 mb-1">
                        <div className={`border border-current rounded-sm ${
                          r === "1:1" ? "w-4 h-4" :
                          r === "16:9" ? "w-6 h-3.5" :
                          r === "9:16" ? "w-3.5 h-6" :
                          r === "3:4" ? "w-3.5 h-5" :
                          "w-5 h-4" // 4:3
                        }`} />
                      </div>
                      <span className="text-[9px] font-bold font-mono">{r}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Advanced Model Settings Accordion */}
            <div className="border border-slate-800 bg-[#1A1A1E]/30 rounded-lg p-3.5 space-y-4">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                <Settings2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>3. DALL-E 专业参数配置</span>
              </div>

              {/* Model Choice */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-500 block uppercase">生成引擎:</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModel("gpt-image-2")}
                    className={`px-2 py-1.5 rounded border text-xs font-mono transition-all text-center ${
                      model === "gpt-image-2" || model === "dall-e-3"
                        ? "bg-indigo-950/40 border-indigo-500 text-indigo-400 font-bold"
                        : "bg-transparent border-slate-800 text-slate-400"
                    }`}
                  >
                    GPT Image 2 (超绝)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModel("gpt-image-1")}
                    className={`px-2 py-1.5 rounded border text-xs font-mono transition-all text-center ${
                      model === "gpt-image-1" || model === "dall-e-2"
                        ? "bg-indigo-950/40 border-indigo-500 text-indigo-400 font-bold"
                        : "bg-transparent border-slate-800 text-slate-400"
                    }`}
                  >
                    GPT Image 1 (复古)
                  </button>
                </div>
              </div>

              {(model === "gpt-image-2" || model === "dall-e-3") && (
                <div className="pt-1">
                  {/* Quality Setting */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 block uppercase">质量 (Quality):</span>
                    <select
                      value={quality}
                      onChange={(e) => setQuality(e.target.value as any)}
                      className="w-full bg-[#1A1A1E] border border-slate-700 rounded py-1 px-2 text-xs text-slate-300 focus:outline-none"
                    >
                      <option value="standard">Standard (标准)</option>
                      <option value="hd">HD (超清细节)</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Launch Button */}
            <button
              type="submit"
              disabled={isGenerating || !prompt.trim()}
              className={`w-full py-4 rounded-xl text-xs font-bold tracking-widest uppercase flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all ${
                isGenerating 
                  ? "bg-indigo-900/30 text-indigo-300 border-indigo-800/30 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950/30 active:scale-[0.98]"
              }`}
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  正在描绘画布世界...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  GENERATE IMAGE
                </>
              )}
            </button>
          </form>
        </div>

        {/* Global Toolbar Bottom Actions */}
        <div className="p-4 border-t border-slate-800 bg-[#111114] grid grid-cols-2 gap-2">
          <button
            onClick={onAddTextNodeAtCenter}
            className="flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-800 rounded text-xs font-semibold text-slate-300 hover:bg-slate-800/80 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
            title="在画布中央添加一张手记/便签"
          >
            <StickyNote className="w-3.5 h-3.5" />
            新建便签
          </button>
          <button
            onClick={onClearCanvas}
            className="flex items-center justify-center gap-1.5 px-3 py-2 border border-red-950/35 rounded text-xs font-semibold text-red-400 hover:bg-red-950/40 hover:text-red-300 transition-all cursor-pointer"
            title="清空当前画布上的所有元素"
          >
            <FolderHeart className="w-3.5 h-3.5" />
            清空画布
          </button>
        </div>
      </motion.div>

      {/* Collapse / Expand Toggle Tab */}
      <div className="flex flex-col justify-center h-full">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="bg-[#111114] border border-l-0 border-slate-800 text-slate-400 hover:text-white p-2 rounded-r-lg shadow-2xl transition-colors hover:bg-slate-800 cursor-pointer flex items-center justify-center h-16 w-6 focus:outline-none focus:ring-0 z-40"
          title={isCollapsed ? "展开控制台" : "收起控制台"}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
