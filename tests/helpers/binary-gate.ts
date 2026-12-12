import { execFileSync } from "node:child_process";

export type BinaryProbe = (
  command: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
) => boolean;

export interface BinaryProbeOptions {
  env?: NodeJS.ProcessEnv;
  probe?: BinaryProbe;
}

function defaultBinaryProbe(
  command: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
): boolean {
  try {
    execFileSync(command, [...args], { stdio: "ignore", timeout: 5_000, env });
    return true;
  } catch {
    return false;
  }
}

/**
 * True when `command` can be executed with `args` (defaults to `["--version"]`).
 */
export function hasBinary(
  command: string,
  args: readonly string[] = ["--version"],
  options: BinaryProbeOptions = {},
): boolean {
  const env = options.env ?? process.env;
  const probe = options.probe ?? defaultBinaryProbe;
  return probe(command, args, env);
}

/**
 * True when both ffmpeg and ffprobe can be executed, honoring FFMPEG_PATH and
 * FFPROBE_PATH overrides the same way the API's media engine does.
 */
export function hasFfmpeg(options: BinaryProbeOptions = {}): boolean {
  const env = options.env ?? process.env;
  const ffmpeg = env.FFMPEG_PATH?.trim() || "ffmpeg";
  const ffprobe = env.FFPROBE_PATH?.trim() || "ffprobe";
  return (
    hasBinary(ffmpeg, ["-version"], { ...options, env }) &&
    hasBinary(ffprobe, ["-version"], { ...options, env })
  );
}
