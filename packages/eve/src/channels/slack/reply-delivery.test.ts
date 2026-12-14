import { describe, expect, it, vi } from "vitest";

import { postCompletedSlackReply, withFinalReplyDelivery } from "#channels/slack/reply-delivery.js";
import type { SlackContext } from "#channels/slack/types.js";

function makeChannel(post = vi.fn(async () => ({ id: "2.0", raw: { ok: true } }))) {
  const channel: SlackContext = {
    slack: {
      channelId: "C012345678",
      codeChannel: false,
      request: vi.fn(async () => ({ ok: true })),
      teamId: "T01",
      threadTs: "1.0",
      uploadFiles: vi.fn(async () => ({ fileIds: [], raw: { ok: true } })),
    },
    thread: {
      listParticipants: vi.fn(async () => []),
      mentionUser: (userId: string) => `<@${userId}>`,
      post,
      postDirectMessage: vi.fn(async () => ({ id: "2.0", raw: { ok: true } })),
      postEphemeral: vi.fn(async () => ({ id: "2.0", raw: { ok: true } })),
      recentMessages: [],
      refresh: vi.fn(async () => {}),
      startTyping: vi.fn(async () => {}),
    },
  };
  return { channel, post };
}

describe("postCompletedSlackReply entity mention linking", () => {
  it("converts bare user and channel IDs in plain Markdown replies", async () => {
    const { channel, post } = makeChannel();

    await postCompletedSlackReply(channel, "Check with @U01234567 in #C012345678.");

    expect(post).toHaveBeenCalledWith("Check with <@U01234567> in <#C012345678>.");
  });

  it("converts bare IDs in markdown blocks and notification text without touching other blocks", async () => {
    const { channel, post } = makeChannel();
    const contextBlock = {
      elements: [{ text: "footer @U01234567", type: "plain_text" }],
      type: "context",
    };

    await postCompletedSlackReply(channel, {
      blocks: [{ text: "Ask @U01234567 in #C012345678", type: "markdown" }, contextBlock],
      markdown: "Ask @U01234567 in #C012345678",
      text: "Ask @U01234567",
    });

    expect(post).toHaveBeenCalledWith({
      blocks: [{ text: "Ask <@U01234567> in <#C012345678>", type: "markdown" }, contextBlock],
      text: "Ask <@U01234567>",
    });
  });
});

describe("withFinalReplyDelivery entity mention linking", () => {
  it("passes linked reply text to custom content.completed renderers", async () => {
    const received: unknown[] = [];
    const wrapped = withFinalReplyDelivery(async (event) => {
      received.push(event.data.value);
    });

    await wrapped(
      {
        data: {
          kind: "text",
          partId: "p1",
          phase: "reply",
          runId: "r1",
          value: "Looping in @U01234567 from #C012345678 (`@U99999999`)",
        },
        type: "content.completed",
      } as never,
      {
        channel: { state: {}, thread: { post: vi.fn() } },
        session: { turn: { id: "t1" } },
      } as never,
    );

    expect(received).toEqual(["Looping in <@U01234567> from <#C012345678> (`@U99999999`)"]);
  });

  it("leaves narration text untouched", async () => {
    const received: unknown[] = [];
    const wrapped = withFinalReplyDelivery(async (event) => {
      received.push(event.data.value);
    });

    await wrapped(
      {
        data: {
          kind: "text",
          partId: "p1",
          phase: "narration",
          runId: "r1",
          value: "Checking @U01234567",
        },
        type: "content.completed",
      } as never,
      {
        channel: { state: {}, thread: { post: vi.fn() } },
        session: { turn: { id: "t1" } },
      } as never,
    );

    expect(received).toEqual(["Checking @U01234567"]);
  });
});
