import { slackMrkdwnToMarkdown } from "#compiled/@chat-adapter/slack/format.js";

const PROTECTED_ENTITY_SPAN =
  /```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|https?:\/\/[^\s<>]+/gu;
const BARE_USER_ID = /(?<![<\w])@([UW][A-Z0-9]{7,12})\b/gu;
const BARE_CHANNEL_ID = /(?<![<\w])#([CG][A-Z0-9]{7,12})\b/gu;

export function linkSlackEntityIds(input: string): string {
  if (!input.includes("@") && !input.includes("#")) return input;
  let result = "";
  let lastIndex = 0;
  for (const match of input.matchAll(PROTECTED_ENTITY_SPAN)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      result += linkPlainSegment(input.slice(lastIndex, start));
    }
    result += match[0];
    lastIndex = start + match[0].length;
  }
  if (lastIndex < input.length) {
    result += linkPlainSegment(input.slice(lastIndex));
  }
  return result;
}

function linkPlainSegment(segment: string): string {
  return segment.replace(BARE_USER_ID, "<@$1>").replace(BARE_CHANNEL_ID, "<#$1>");
}

export function slackMrkdwnToGfm(input: string): string {
  const segments = splitCodeFences(input);
  return segments
    .map((segment) => (segment.kind === "code" ? segment.text : slackToMarkdown(segment.text)))
    .join("");
}

type Segment = { readonly kind: "text" | "code"; readonly text: string };

function splitCodeFences(input: string): Segment[] {
  const segments: Segment[] = [];
  const fenceRe = /```[\s\S]*?```|`[^`\n]+`/gu;
  let lastIndex = 0;
  for (const match of input.matchAll(fenceRe)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ kind: "text", text: input.slice(lastIndex, start) });
    }
    segments.push({ kind: "code", text: match[0] });
    lastIndex = start + match[0].length;
  }
  if (lastIndex < input.length) {
    segments.push({ kind: "text", text: input.slice(lastIndex) });
  }
  return segments;
}

function slackToMarkdown(input: string): string {
  return slackMrkdwnToMarkdown(input.replace(/<!(channel|here|everyone)>/gu, "@$1"));
}
