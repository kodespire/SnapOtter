import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hasBinary, hasFfmpeg } from "../../helpers/binary-gate.js";

const root = path.resolve(import.meta.dirname, "../../..");

describe("binary-gate (#6082)", () => {
  it("detects an executable binary and rejects a missing one", () => {
    expect(hasBinary(process.execPath, ["--version"])).toBe(true);
    expect(hasBinary("/nonexistent/snapotter-missing-binary", ["--version"])).toBe(false);
  });

  it("passes default --version args and env to the probe", () => {
    const calls: Array<{ command: string; args: readonly string[]; path?: string }> = [];
    const env = { PATH: "/custom/bin" };
    const found = hasBinary("qpdf", undefined, {
      env,
      probe: (command, args, probeEnv) => {
        calls.push({ command, args, path: probeEnv.PATH });
        return true;
      },
    });
    expect(found).toBe(true);
    expect(calls).toEqual([{ command: "qpdf", args: ["--version"], path: "/custom/bin" }]);
  });

  it("requires both ffmpeg and ffprobe in hasFfmpeg", () => {
    const calls: Array<[string, readonly string[]]> = [];
    expect(
      hasFfmpeg({
        env: {},
        probe: (command, args) => {
          calls.push([command, args]);
          return true;
        },
      }),
    ).toBe(true);
    expect(calls).toEqual([
      ["ffmpeg", ["-version"]],
      ["ffprobe", ["-version"]],
    ]);

    const missingFfmpegCalls: string[] = [];
    expect(
      hasFfmpeg({
        env: {},
        probe: (command) => {
          missingFfmpegCalls.push(command);
          return false;
        },
      }),
    ).toBe(false);
    expect(missingFfmpegCalls).toEqual(["ffmpeg"]);

    expect(
      hasFfmpeg({
        env: {},
        probe: (command) => command === "ffmpeg",
      }),
    ).toBe(false);
  });

  it("honors FFMPEG_PATH and FFPROBE_PATH overrides and ignores blank values", () => {
    const overrideCalls: string[] = [];
    expect(
      hasFfmpeg({
        env: { FFMPEG_PATH: " /opt/ffmpeg/bin/ffmpeg ", FFPROBE_PATH: "/opt/ffmpeg/bin/ffprobe" },
        probe: (command) => {
          overrideCalls.push(command);
          return true;
        },
      }),
    ).toBe(true);
    expect(overrideCalls).toEqual(["/opt/ffmpeg/bin/ffmpeg", "/opt/ffmpeg/bin/ffprobe"]);

    const blankFallbackCalls: string[] = [];
    expect(
      hasFfmpeg({
        env: { FFMPEG_PATH: "   ", FFPROBE_PATH: "" },
        probe: (command) => {
          blankFallbackCalls.push(command);
          return true;
        },
      }),
    ).toBe(true);
    expect(blankFallbackCalls).toEqual(["ffmpeg", "ffprobe"]);

    expect(
      hasFfmpeg({
        env: { FFMPEG_PATH: "/nonexistent/snapotter-ffmpeg" },
      }),
    ).toBe(false);
  });

  it("gates only the ffmpeg-dependent test in media-player-mode.spec.ts", () => {
    const spec = readFileSync(path.join(root, "tests/e2e/media-player-mode.spec.ts"), "utf8");
    expect(spec).toContain("hasFfmpeg");
    expect(spec).toMatch(/test\.skip\(!HAS_FFMPEG,/);
    const controlsTestIndex = spec.indexOf(
      'test("media player video element has controls attribute"',
    );
    expect(controlsTestIndex).toBeGreaterThan(0);
    expect(spec.slice(controlsTestIndex)).not.toContain("test.skip");
  });
});
