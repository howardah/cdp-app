import type {
  CdpFileType,
  InputDefinition,
  OutputDefinition,
  ProcessCategory,
  ProcessDefinition,
} from "./catalog.types";

/** Plain-language names for catalog values that are otherwise wire identifiers. */
const fileTypeLabels: Record<CdpFileType, string> = {
  soundfile: "sound",
  "analysis-ana": "analysis",
  "analysis-pvx": "pvx analysis",
  "binary-pitch": "pitch",
  "binary-formant": "formants",
  breakpoint: "breakpoint",
  "cuts-data": "cut list",
  "slice-data": "slice list",
  "text-data": "text",
  "binary-envelope": "envelope",
  mixfile: "mixfile",
  "domain-image": "image",
};
export const fileTypeLabel = (type: string) => fileTypeLabels[type as CdpFileType] ?? type;

const categoryLabels: Record<ProcessCategory, string> = {
  "time-domain": "Time domain",
  spectral: "Spectral",
  "edit-and-mix": "Edit and mix",
  utilities: "Utilities",
};
export const categoryLabel = (category: ProcessCategory) => categoryLabels[category];

function outputLabels(output: OutputDefinition): string[] {
  switch (output.kind) {
    case "singleFile":
      return [fileTypeLabel(output.fileType)];
    case "genericRoot":
    case "autoNamedGeneric":
      return [`several ${fileTypeLabel(output.fileType)} files`];
    case "composite":
      return output.components.map((component) => fileTypeLabel(component.fileType));
    case "stdoutReport":
      return ["on-screen report"];
    case "none":
      return ["no file"];
  }
}

const unique = <T>(items: T[]) => [...new Set(items)];
const memo = new WeakMap<ProcessDefinition, { inputs: string[]; outputs: string[] }>();

/** Distinct input and output labels across a process's modes; computed once each. */
export function signalContract(process: ProcessDefinition) {
  let contract = memo.get(process);
  if (!contract) {
    contract = {
      inputs: unique(
        process.modes.flatMap((mode) =>
          mode.inputs.flatMap((input) => input.fileTypes.map(fileTypeLabel)),
        ),
      ),
      outputs: unique(process.modes.flatMap((mode) => outputLabels(mode.output))),
    };
    memo.set(process, contract);
  }
  return contract;
}

export const writesFile = (output: OutputDefinition) =>
  output.kind !== "stdoutReport" && output.kind !== "none";

/** Explains a channel-count mismatch, using the limits this input declares. */
export function channelWarning(input: InputDefinition, channels?: number): string | undefined {
  const limit = input.constraints.find((constraint) => constraint.kind === "channels");
  if (!limit || channels === undefined) return undefined;
  const { min = 1, max = Infinity } = limit;
  if (channels >= min && channels <= max) return undefined;
  const wanted =
    min === max
      ? ({ 1: "a mono", 2: "a stereo" }[min] ?? `a ${min}-channel`)
      : max === Infinity
        ? `at least ${min} channels in the`
        : `${min} to ${max} channels in the`;
  return `This input needs ${wanted} soundfile. The selected file has ${channels} channel${channels === 1 ? "" : "s"}.`;
}
