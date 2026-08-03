import React, { useRef, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  ZoomIn, 
  ZoomOut, 
  Maximize, 
  Hand, 
  MousePointer, 
  Trash2, 
  Download, 
  FileImage, 
  Calendar, 
  ExternalLink,
  Plus,
  StickyNote,
  Eye,
  Settings,
  HelpCircle,
  Copy,
  Check,
  Sparkles
} from "lucide-react";
import { CanvasNode, AspectRatio } from "../types";

interface CanvasProps {
  nodes: CanvasNode[];
  onUpdateNode: (id: string, updates: Partial<CanvasNode>) => void;
  onDeleteNode: (id: string) => void;
  activeNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  zoom: number;
  setZoom: (z: number) => void;
  panX: number;
  setPanX: (x: number) => void;
  panY: number;
  setPanY: (y: number) => void;
  onAddTextNode: (x: number, y: number) => void;
  onGenerateAtPosition: (x: number, y: number) => void;
  styleRefId?: string | null;
  setStyleRefId?: (id: string | null) => void;
  subjectRefId?: string | null;
  setSubjectRefId?: (id: string | null) => void;
}

export default function Canvas({
  nodes,
  onUpdateNode,
  onDeleteNode,
  activeNodeId,
  onSelectNode,
  zoom,
  setZoom,
  panX,
  setPanX,
  panY,
  setPanY,
  onAddTextNode,
  onGenerateAtPosition,
  styleRefId = null,
  setStyleRefId,
  subjectRefId = null,
  setSubjectRefId
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<"select" | "pan">("select");
  const [isPanning, setIsPanning] = useState(false);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [nodeDragStartOffset, setNodeDragStartOffset] = useState({ x: 0, y: 0 });
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<CanvasNode | null>(null);

  // Programmatically download generated image bypassing CORS navigations
  const handleDownloadImage = async (e: React.MouseEvent, url: string, promptText: string) => {
    e.stopPropagation();
    try {
      const response = await fetch(url, { mode: "cors", credentials: "omit" });
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      const safeName = promptText
        ? promptText.slice(0, 30).replace(/[^\w\s\u4e00-\u9fa5]/g, "").trim()
        : "generated-image";
      link.download = `${safeName || "canvas-image"}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Direct fetch download failed, falling back to window.open", err);
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.download = "image.png";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Keyboard listeners for space-panning and tool swapping
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        setIsSpacePressed(true);
      }
      if (document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        if (e.key === "v" || e.key === "V") setTool("select");
        if (e.key === "h" || e.key === "H") setTool("pan");
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Track cursor coordinates on the infinite canvas
  const getCanvasCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - panX) / zoom,
      y: (clientY - rect.top - panY) / zoom
    };
  };

  // Figma-style Zoom-to-Cursor on Wheel
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const zoomFactor = 1.08;
    const nextZoom = e.deltaY < 0 
      ? Math.min(zoom * zoomFactor, 3.0) 
      : Math.max(zoom / zoomFactor, 0.15);
    
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const newPanX = mouseX - (mouseX - panX) * (nextZoom / zoom);
    const newPanY = mouseY - (mouseY - panY) * (nextZoom / zoom);

    setZoom(nextZoom);
    setPanX(newPanX);
    setPanY(newPanY);
  };

  // Handle Pointer Down (Supports both Canvas Pan and Node Drag)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // If clicked on an input or text box inside a node, let standard events handle it
    const target = e.target as HTMLElement;
    if (target.closest(".interactive-input")) return;

    const canvasCoords = getCanvasCoords(e.clientX, e.clientY);
    
    // Check if clicked a node
    const nodeElement = target.closest("[data-node-id]");
    if (nodeElement && (tool === "select" && !isSpacePressed)) {
      const nodeId = nodeElement.getAttribute("data-node-id")!;
      onSelectNode(nodeId);
      setDraggedNodeId(nodeId);
      const clickedNode = nodes.find(n => n.id === nodeId);
      if (clickedNode) {
        setNodeDragStartOffset({
          x: canvasCoords.x - clickedNode.x,
          y: canvasCoords.y - clickedNode.y
        });
      }
      e.stopPropagation();
      return;
    }

    // Otherwise, drag canvas (panning)
    if (tool === "pan" || isSpacePressed || e.button === 1 || e.button === 2) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - panX, y: e.clientY - panY });
      onSelectNode(null); // Deselect when clicking empty space
      containerRef.current?.setPointerCapture(e.pointerId);
    }
  };

  // Handle Pointer Move
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggedNodeId) {
      const canvasCoords = getCanvasCoords(e.clientX, e.clientY);
      const updatedX = canvasCoords.x - nodeDragStartOffset.x;
      const updatedY = canvasCoords.y - nodeDragStartOffset.y;
      
      // Round to nearest multiple of 4 for a subtle grid snap feel
      const snappedX = Math.round(updatedX / 4) * 4;
      const snappedY = Math.round(updatedY / 4) * 4;

      onUpdateNode(draggedNodeId, { x: snappedX, y: snappedY });
      return;
    }

    if (isPanning) {
      setPanX(e.clientX - panStart.x);
      setPanY(e.clientY - panStart.y);
    }
  };

  // Handle Pointer Up
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggedNodeId) {
      setDraggedNodeId(null);
    }
    if (isPanning) {
      setIsPanning(false);
      containerRef.current?.releasePointerCapture(e.pointerId);
    }
  };

  // Double click to add a Text Note / Sticky Note
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-node-id]")) return; // Only trigger if double clicked on canvas
    
    const coords = getCanvasCoords(e.clientX, e.clientY);
    onAddTextNode(coords.x - 120, coords.y - 120);
  };

  const resetView = () => {
    setZoom(1);
    setPanX(window.innerWidth / 2 - 400);
    setPanY(window.innerHeight / 2 - 300);
  };

  // Copy revised prompt to clipboard safely
  const handleCopyPrompt = async (text: string, id: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch (err) {
      console.warn("Clipboard copy failed safely:", err);
    }
  };

  // Helper to get aspect ratio styling for the card preview image
  const getImageRatioClasses = (ratio: AspectRatio) => {
    switch (ratio) {
      case "16:9": return "aspect-[16/9]";
      case "9:16": return "aspect-[9/16] max-h-[450px]";
      case "4:3": return "aspect-[4/3]";
      case "3:4": return "aspect-[3/4] max-h-[450px]";
      case "1:1":
      default: return "aspect-square";
    }
  };

  // Helper to determine pixel width/height indicators for various ratios
  const getDimensionLabel = (ratio: AspectRatio, model: string) => {
    if (model === "dall-e-3" || model === "gpt-image-2") {
      switch (ratio) {
        case "16:9": return "1792 × 1024 (16:9)";
        case "9:16": return "1024 × 1792 (9:16)";
        case "4:3": return "1024 × 1024 (Scaled 4:3)";
        case "3:4": return "1024 × 1024 (Scaled 3:4)";
        case "1:1":
        default: return "1024 × 1024 (1:1)";
      }
    } else {
      switch (ratio) {
        case "16:9": return "1024 × 1024 (Crop 16:9)";
        case "9:16": return "1024 × 1024 (Crop 9:16)";
        case "4:3": return "1024 × 1024 (Crop 4:3)";
        case "3:4": return "1024 × 1024 (Crop 3:4)";
        case "1:1":
        default: return "1024 × 1024 (1:1)";
      }
    }
  };

  return (
    <div 
      id="infinite-canvas-container"
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none bg-[#050505] text-slate-100 cursor-${
        isSpacePressed || tool === "pan" ? (isPanning ? "grabbing" : "grab") : "default"
      }`}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Dynamic Dotted Grid Background */}
      <div 
        className="absolute inset-0 pointer-events-none transition-none"
        style={{
          backgroundImage: "radial-gradient(rgba(99, 102, 241, 0.12) 1.5px, transparent 1.5px)",
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${panX}px ${panY}px`,
        }}
      />

      {/* Axis Lines for Origin Context */}
      <div 
        className="absolute pointer-events-none border-t border-dashed border-indigo-500/12 w-full"
        style={{ top: `${panY}px`, left: 0 }}
      />
      <div 
        className="absolute pointer-events-none border-l border-dashed border-indigo-500/12 h-full"
        style={{ left: `${panX}px`, top: 0 }}
      />

      {/* Origin Marker */}
      <div 
        className="absolute w-2 h-2 rounded-full bg-indigo-500/30 pointer-events-none -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${panX}px`, top: `${panY}px` }}
      />

      {/* Real-time responsive coordinate status tracker */}
      <div className="absolute bottom-6 left-6 text-slate-400 font-mono text-[10px] flex gap-4 bg-[#111114]/85 px-3 py-1.5 rounded border border-slate-800 backdrop-blur-md z-40">
        <span className="flex items-center gap-1"><span className="text-slate-500 font-bold">X:</span>{Math.round(panX)}</span>
        <span className="flex items-center gap-1"><span className="text-slate-500 font-bold">Y:</span>{Math.round(panY)}</span>
        <span className="flex items-center gap-1"><span className="text-slate-500 font-bold">ZOOM:</span>{Math.round(zoom * 100)}%</span>
      </div>

      {/* Instructions on empty canvas */}
      {nodes.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-slate-500 max-w-md mx-auto text-center px-6">
          <Sparkles className="w-12 h-12 text-indigo-400/40 mb-4 animate-pulse" />
          <h2 className="text-xl font-medium text-slate-400 mb-2">你的灵感画布是空的</h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-4">
            在左侧输入提示词，选择尺寸即可在画布中央生成图像；或者<span className="text-indigo-400 font-semibold">双击画布</span>在任意位置新建一个便签卡片，或点击下方快捷键开始！
          </p>
          <div className="flex flex-wrap gap-2 justify-center text-xs text-slate-600">
            <span className="bg-slate-900 px-2 py-1 rounded border border-slate-800">Space + 拖拽 移动画布</span>
            <span className="bg-slate-900 px-2 py-1 rounded border border-slate-800">滚轮 缩放视口</span>
            <span className="bg-slate-900 px-2 py-1 rounded border border-slate-800">拖拽卡片 重新排版</span>
          </div>
        </div>
      )}

      {/* Infinite Canvas Content Viewport */}
      <div 
        id="canvas-viewport"
        className="absolute origin-top-left transition-none"
        style={{
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
        }}
      >
        {nodes.map((node) => {
          const isActive = activeNodeId === node.id;
          
          return (
            <div
              key={node.id}
              data-node-id={node.id}
              style={{
                position: "absolute",
                left: `${node.x}px`,
                top: `${node.y}px`,
                width: `${node.width}px`,
                zIndex: isActive ? 50 : 10,
              }}
              className={`group rounded-lg bg-[#111114] border ${
                isActive 
                  ? "border-indigo-500 shadow-[0_0_25px_rgba(99,102,241,0.25)] ring-2 ring-indigo-500/15" 
                  : "border-slate-800 shadow-xl hover:border-slate-700 hover:shadow-2xl hover:shadow-indigo-500/5"
              } transition-shadow duration-200 cursor-grab active:cursor-grabbing pointer-events-auto overflow-hidden`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(node.id);
              }}
            >
              {/* Card Header (Drag handle & info) */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#1A1A1E] border-b border-slate-800">
                <div className="flex items-center gap-2 max-w-[70%]">
                  <div className={`w-2 h-2 rounded-full ${node.type === "loading" ? "bg-amber-400 animate-pulse" : node.isMock ? "bg-[#00f2fe]" : "bg-indigo-500"}`} />
                  <span className="text-[10px] font-mono tracking-wide text-slate-400 truncate uppercase">
                    {node.type === "text" ? "便签笔记" : `${node.model} · ${node.ratio}`}
                  </span>
                </div>
                
                {/* Actions */}
                <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                  {node.type === "image" && (
                    <>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setPreviewImage(node); }}
                        title="查看大图"
                        className="p-1 hover:bg-slate-800 text-slate-300 hover:text-white rounded transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={(e) => handleDownloadImage(e, node.url!, node.prompt)}
                        title="下载图片"
                        className="p-1 hover:bg-slate-800 text-slate-300 hover:text-white rounded transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <a 
                        href={node.url} 
                        target="_blank" 
                        rel="noreferrer referrer"
                        title="在新页面打开图片"
                        className="p-1 hover:bg-slate-800 text-slate-300 hover:text-white rounded transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </>
                  )}
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNode(node.id);
                    }}
                    title="删除"
                    className="p-1 hover:bg-red-950/50 text-slate-400 hover:text-red-400 rounded transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Content */}
              {node.type === "loading" ? (
                <div className="p-8 flex flex-col items-center justify-center text-center space-y-4 bg-[#111114]">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                    <Sparkles className="w-5 h-5 text-indigo-400 absolute inset-0 m-auto animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase text-slate-400 tracking-wider">CREATING MASTERPIECE...</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      DALL-E 3 ENGINE IS RENDERING
                    </p>
                  </div>
                  <div className="w-full bg-[#1A1A1E] rounded p-3 text-left border border-slate-800">
                    <p className="text-xs text-slate-400 line-clamp-3 font-mono leading-relaxed select-all">
                      {node.prompt}
                    </p>
                  </div>
                </div>
              ) : node.type === "text" ? (
                <div className="p-4 bg-[#111114]">
                  <textarea
                    value={node.prompt}
                    onChange={(e) => onUpdateNode(node.id, { prompt: e.target.value })}
                    placeholder="输入笔记或灵感，支持双击任何地方来创建便签..."
                    className="interactive-input w-full min-h-[140px] bg-transparent text-sm text-slate-300 placeholder-slate-600 border-none outline-none resize-none focus:ring-0 leading-relaxed"
                  />
                  <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-800/50 text-[10px] text-slate-500">
                    <span>最后更新: {new Date(node.createdAt).toLocaleTimeString()}</span>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        // Turn text node into a prompt and trigger generation nearby
                        onGenerateAtPosition(node.x + node.width + 40, node.y);
                      }}
                      className="interactive-input flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-semibold uppercase tracking-wider transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      作为提示词生图
                    </button>
                  </div>
                </div>
              ) : (
                <div className="relative bg-slate-950">
                  {/* Image Display */}
                  <div className={`relative overflow-hidden w-full ${getImageRatioClasses(node.ratio)} group-hover:scale-[1.01] transition-transform duration-300`}>
                    <img 
                      src={node.url} 
                      alt={node.prompt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                    
                    {/* Corner badge for Mock vs Real */}
                    <div className="absolute top-2.5 left-2.5 flex gap-1.5 pointer-events-none">
                      {node.isMock && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-950/85 backdrop-blur border border-cyan-800 text-[9px] font-semibold text-cyan-400 uppercase tracking-wider">
                          DEMO (免Key)
                        </span>
                      )}
                    </div>

                    {/* Top Right Reference Badges */}
                    <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 pointer-events-none z-20">
                      {styleRefId === node.id && (
                        <span className="px-2 py-0.5 rounded bg-indigo-600 border border-indigo-400 text-[9px] font-bold text-white shadow-lg shadow-indigo-500/30">
                          🎨 风格参考图
                        </span>
                      )}
                      {subjectRefId === node.id && (
                        <span className="px-2 py-0.5 rounded bg-indigo-600 border border-indigo-400 text-[9px] font-bold text-white shadow-lg shadow-indigo-500/30">
                          🎯 内容参考图
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Expanded detail footer info on node */}
                  <div className="p-3.5 bg-slate-900/90 border-t border-slate-800/80 space-y-2.5">
                    <div className="flex justify-between items-start gap-2">
                      <div className="space-y-1 w-full">
                        <p className="text-xs font-medium text-slate-300 line-clamp-2 leading-relaxed">
                          {node.prompt}
                        </p>
                        {node.revisedPrompt && node.revisedPrompt !== node.prompt && (
                          <details className="interactive-input">
                            <summary className="text-[10px] text-indigo-400 hover:text-indigo-300 cursor-pointer outline-none select-none py-0.5 font-semibold">
                              查看 OpenAI 优化后的长提示词 (Revised Prompt)
                            </summary>
                            <p className="text-[10px] text-slate-400 mt-1.5 bg-slate-950 p-2 rounded border border-slate-800 font-mono leading-relaxed select-all">
                              {node.revisedPrompt}
                            </p>
                          </details>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-2 border-t border-slate-800/60 font-mono">
                      <div className="flex items-center gap-1.5">
                        <FileImage className="w-3 h-3 text-slate-500" />
                        <span>{getDimensionLabel(node.ratio, node.model)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyPrompt(node.revisedPrompt || node.prompt, node.id);
                          }}
                          className="interactive-input p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1"
                          title="复制完整提示词"
                        >
                          {copiedId === node.id ? (
                            <>
                              <Check className="w-3 h-3 text-green-400" />
                              <span className="text-green-400">已复制</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>复制</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Image Reference Selection Actions */}
                    <div className="flex gap-2 pt-2 border-t border-slate-800/40">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (setStyleRefId) {
                            setStyleRefId(styleRefId === node.id ? null : node.id);
                          }
                        }}
                        className={`flex-1 flex items-center justify-center gap-1 py-1 px-1.5 rounded text-[10px] font-bold transition-all ${
                          styleRefId === node.id
                            ? "bg-indigo-600 text-white border border-indigo-500 shadow-lg shadow-indigo-500/10"
                            : "bg-slate-950/60 hover:bg-slate-900 border border-slate-850 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <span>🎨 {styleRefId === node.id ? "已为风格参考" : "设为风格参考"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (setSubjectRefId) {
                            setSubjectRefId(subjectRefId === node.id ? null : node.id);
                          }
                        }}
                        className={`flex-1 flex items-center justify-center gap-1 py-1 px-1.5 rounded text-[10px] font-bold transition-all ${
                          subjectRefId === node.id
                            ? "bg-indigo-600 text-white border border-indigo-500 shadow-lg shadow-indigo-500/10"
                            : "bg-slate-950/60 hover:bg-slate-900 border border-slate-850 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <span>🎯 {subjectRefId === node.id ? "已为内容参考" : "设为内容参考"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Canvas Controls (Bottom Right) */}
      <div className="absolute bottom-6 right-6 flex items-center gap-3 pointer-events-auto bg-[#111114]/90 backdrop-blur-md px-4 py-2.5 rounded-lg border border-slate-800 shadow-2xl z-40">
        <div className="flex items-center border-r border-slate-800 pr-3 mr-1 gap-1">
          <button 
            onClick={() => setTool("select")}
            className={`p-1.5 rounded transition-colors ${tool === "select" ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-400 hover:text-white"}`}
            title="选择与拖拽 (V)"
          >
            <MousePointer className="w-4 h-4" />
          </button>
          <button 
            onClick={() => setTool("pan")}
            className={`p-1.5 rounded transition-colors ${tool === "pan" ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-400 hover:text-white"}`}
            title="平移画布 (H / Space+拖拽)"
          >
            <Hand className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => setZoom(Math.max(zoom / 1.15, 0.15))}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="缩小"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          
          <span className="text-xs font-mono font-bold text-slate-300 min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>

          <button 
            onClick={() => setZoom(Math.min(zoom * 1.15, 3))}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="放大"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button 
            onClick={resetView}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="自适应居中"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center border-l border-slate-800 pl-3 ml-1 gap-1">
          <button 
            onClick={() => onAddTextNode( -panX/zoom + 150, -panY/zoom + 150 )}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-indigo-400 transition-colors"
            title="新建便签卡片"
          >
            <StickyNote className="w-4 h-4" />
          </button>
          <button 
            onClick={() => setShowHelp(!showHelp)}
            className={`p-1.5 rounded transition-colors ${showHelp ? "text-indigo-400 bg-indigo-950/40" : "hover:bg-slate-800 text-slate-400 hover:text-white"}`}
            title="操作说明"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating Canvas Mini-Legend Instructions */}
      {showHelp && (
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-20 right-6 bg-[#111114]/95 backdrop-blur-md p-4 rounded-lg border border-slate-800 shadow-2xl max-w-xs text-xs space-y-3 text-slate-300 z-40"
        >
          <h4 className="font-bold text-indigo-400 flex items-center gap-1 uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5" /> 
            画布操作指南
          </h4>
          <ul className="space-y-2 list-none p-0 m-0">
            <li className="flex items-start gap-2">
              <span className="text-indigo-400 font-bold">•</span>
              <div>
                <span className="text-slate-100 font-semibold">平移画布：</span>
                按住 <kbd className="bg-slate-900 px-1 py-0.5 rounded border border-slate-800 text-[10px]">Space 键</kbd> 拖拽鼠标，或者选择下方 <Hand className="w-3 h-3 inline mb-0.5" /> 工具。
              </div>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-indigo-400 font-bold">•</span>
              <div>
                <span className="text-slate-100 font-semibold">精确缩放：</span>
                滚动鼠标滚轮（以光标为中心），或通过右下角加减号。
              </div>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-purple-400 font-bold">•</span>
              <div>
                <span className="text-slate-100 font-medium">整理与排列：</span>
                选中卡片点击并按住头部即可在无限画布上自由拖拉。
              </div>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-indigo-400 font-bold">•</span>
              <div>
                <span className="text-slate-100 font-semibold">快速便签：</span>
                双击画布空白处，即可直接在对应位置创建一个笔记便签。
              </div>
            </li>
          </ul>
        </motion.div>
      )}

      {/* Full screen Image Preview Lightbox */}
      <AnimatePresence>
        {previewImage && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/95 z-50 flex flex-col items-center justify-center p-4 select-text"
            onClick={() => setPreviewImage(null)}
          >
            <motion.div 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="max-w-4xl max-h-[80vh] overflow-hidden rounded-lg border border-slate-800 shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <img 
                src={previewImage.url} 
                alt={previewImage.prompt}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[80vh] object-contain rounded-lg"
              />
            </motion.div>
            <div className="mt-4 max-w-2xl text-center space-y-2 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
              <p className="text-sm text-slate-100 font-medium select-all leading-relaxed bg-[#111114]/80 p-3 rounded-lg border border-slate-800">
                {previewImage.prompt}
              </p>
              {previewImage.revisedPrompt && (
                <p className="text-xs text-slate-400 select-all leading-relaxed bg-slate-950 p-3 rounded-lg border border-slate-800 italic">
                  <span className="text-[10px] text-indigo-400 font-semibold block not-italic mb-1 uppercase tracking-wider">DALL-E 优化细节:</span>
                  {previewImage.revisedPrompt}
                </p>
              )}
              <div className="flex justify-center gap-3 pt-2 text-xs">
                <button 
                  onClick={(e) => handleDownloadImage(e, previewImage.url!, previewImage.prompt)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-4 py-1.5 rounded flex items-center gap-1.5 shadow transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  下载图片
                </button>
                <a 
                  href={previewImage.url} 
                  target="_blank" 
                  rel="noreferrer referrer" 
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-1.5 rounded flex items-center gap-1.5 shadow transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  新窗口查看原图
                </a>
                <button 
                  onClick={() => setPreviewImage(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium px-4 py-1.5 rounded transition-colors"
                >
                  关闭预览
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
