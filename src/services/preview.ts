import { invoke } from "@tauri-apps/api/core";
import type { RunProcessRequest } from "../processes";
import { desktop } from "./runtime";

export interface CommandPreview {
  display: string;
  tokens: string[];
}

/**
 * The webview requests a preview; it never constructs executable arguments.
 * Resolves to null outside the desktop app and rejects with the runtime's reason.
 */
export async function requestCommandPreview(
  request: RunProcessRequest,
): Promise<CommandPreview | null> {
  if (!desktop()) return null;
  return invoke<CommandPreview>("preview_process", { request });
}
