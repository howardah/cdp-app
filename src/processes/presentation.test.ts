import { describe, expect, it } from "vitest";
import {
  channelWarning,
  defaultParameterValues,
  findProcess,
  processCatalog,
  searchCatalog,
  signalContract,
  validateRequest,
} from "./index";
import type { InputDefinition, ParameterValue } from "./index";

const input = (min?: number, max?: number): InputDefinition => ({
  id: "source",
  label: "Source",
  description: "",
  fileTypes: ["soundfile"],
  minItems: 1,
  maxItems: 1,
  ordered: false,
  constraints: min === undefined ? [] : [{ kind: "channels", min, max }],
});

describe("process presentation", () => {
  it("warns about channels only when the input declares a limit", () => {
    expect(channelWarning(input(), 2)).toBeUndefined();
    expect(channelWarning(input(1, 1), 1)).toBeUndefined();
    expect(channelWarning(input(1, 1), 2)).toContain("needs a mono soundfile");
    expect(channelWarning(input(1, 2), 2)).toBeUndefined();
    expect(channelWarning(input(1, 2), 6)).toContain("1 to 2 channels");
    expect(channelWarning(input(2, 2), 1)).toContain("a stereo soundfile");
  });

  it("describes every catalog output in plain language", () => {
    for (const process of processCatalog) {
      const { outputs } = signalContract(process);
      expect(outputs.length, process.id).toBeGreaterThan(0);
      expect(outputs.join(), process.id).not.toMatch(/[a-z][A-Z]|undefined/);
    }
  });
});

describe("catalog search", () => {
  it("matches every term in any order", () => {
    const ids = (query: string) => searchCatalog(query).map((process) => process.id);
    expect(ids("speed modify")).toContain("modify-speed");
    expect(ids("  MODIFY   speed ")).toEqual(ids("speed modify"));
    expect(ids("modify zzzz")).toEqual([]);
  });
});

describe("request validation", () => {
  const process = findProcess("modify-speed")!;
  const mode = process.modes[0];
  const fieldsFor = (paths: string[], parameters: Record<string, ParameterValue>) =>
    validateRequest(process, mode, {
      processId: process.id,
      modeId: mode.id,
      inputs: { source: paths },
      parameters,
      outputPath: "/tmp/out.wav",
    }).map((issue) => issue.field);
  const defaults = defaultParameterValues(mode) as Record<string, ParameterValue>;

  it("treats a blank path as a missing file", () => {
    expect(fieldsFor(["  "], defaults)).toContain("input.source");
    expect(fieldsFor(["/tmp/in.wav"], defaults)).not.toContain("input.source");
  });
  it("checks values that may also be breakpoint files", () => {
    const withRatio = (ratio: ParameterValue) => fieldsFor(["/tmp/in.wav"], { ...defaults, ratio });
    expect(withRatio({ kind: "number", value: NaN })).toContain("parameter.ratio");
    expect(withRatio({ kind: "file", path: "" })).toContain("parameter.ratio");
    expect(withRatio({ kind: "file", path: "/tmp/ratio.brk" })).not.toContain("parameter.ratio");
  });
});
