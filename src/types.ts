export type AspectRatio = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";

export interface CanvasNode {
  id: string;
  type: "image" | "loading" | "text";
  x: number;
  y: number;
  width: number;
  height: number;
  prompt: string;
  revisedPrompt?: string;
  url?: string;
  ratio: AspectRatio;
  createdAt: number;
  model: "gpt-image-2" | "gpt-image-1" | "dall-e-3" | "dall-e-2";
  quality?: "standard" | "hd";
  style?: "vivid" | "natural";
  isMock?: boolean;
}

export interface CanvasState {
  panX: number;
  panY: number;
  zoom: number;
}
