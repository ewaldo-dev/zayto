import {
  buildFeedbackEnvelopeBytes,
  generateSentryEventId,
  parseSentryDsn,
  postFeedbackEnvelope,
} from "../../../src/features/feedback/engine/sentryFeedbackTransport";

function parseEnvelopeText(bytes: Uint8Array): {
  envelopeHeader: Record<string, unknown>;
  itemHeader: Record<string, unknown>;
  itemBody: Record<string, unknown>;
  rawText: string;
} {
  const rawText = new TextDecoder().decode(bytes);
  const lines = rawText.split("\n");
  return {
    envelopeHeader: JSON.parse(lines[0]),
    itemHeader: JSON.parse(lines[1]),
    itemBody: JSON.parse(lines[2]),
    rawText,
  };
}

describe("sentryFeedbackTransport", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test("parseSentryDsn builds query-param envelope URL and rejects invalid DSNs", () => {
    expect(parseSentryDsn("https://abc123@o1.ingest.de.sentry.io/456789")).toEqual({
      endpointUrl:
        "https://o1.ingest.de.sentry.io/api/456789/envelope/?sentry_key=abc123&sentry_version=7",
      publicKey: "abc123",
      projectId: "456789",
    });

    expect(parseSentryDsn("https://pub@localhost:9000/42")).toEqual({
      endpointUrl: "http://localhost:9000/api/42/envelope/?sentry_key=pub&sentry_version=7".replace(
        "http://",
        "https://"
      ),
      publicKey: "pub",
      projectId: "42",
    });

    expect(parseSentryDsn("")).toBeNull();
    expect(parseSentryDsn("ftp://abc@example.com/1")).toBeNull();
    expect(parseSentryDsn("https://example.com/1")).toBeNull();
    expect(parseSentryDsn("not-a-url")).toBeNull();
  });

  test("generateSentryEventId returns 32 lowercase hex characters", () => {
    const id = generateSentryEventId();
    expect(id).toMatch(/^[0-9a-f]{32}$/);
  });

  test("buildFeedbackEnvelopeBytes uses exact UTF-8 byteLength for Surayt/Serto text and preserves JPEG bytes", () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xfe, 0xff, 0xd9]);
    const sertoMessage = "Fout bij ܫܠܳܡܐ in les 3";

    const bytes = buildFeedbackEnvelopeBytes(
      {
        id: "fb_serto_1234",
        category: "language",
        message: sertoMessage,
        route: "/lesson/lesson_03_slomo",
        context: {
          appVersion: "1.0.0",
          contentVersion: "22",
          platform: "android",
          platformVersion: "35",
          screenWidth: 412,
          screenHeight: 915,
          studyContext: {
            lessonId: "lesson_03_slomo",
            wordId: "w_u04_laan_122b53",
            sentenceId: "s_u03_34ee3f181d",
            stepType: "dialogue_listen",
          },
        },
        breadcrumbs: [],
        screenshotBytes: jpegBytes,
      },
      {
        dsn: "https://abc123@o1.ingest.de.sentry.io/456789",
        environment: "production",
        release: "zayto@1.0.0",
        eventId: "0123456789abcdef0123456789abcdef",
        sentAtIso: "2026-12-22T12:00:00.000Z",
        timestampSec: 1797940800,
      }
    );

    // Slice out envelope lines by raw newline bytes so binary JPEG bytes stay untouched
    const firstNl = bytes.indexOf(0x0a);
    const secondNl = bytes.indexOf(0x0a, firstNl + 1);
    const thirdNl = bytes.indexOf(0x0a, secondNl + 1);
    const fourthNl = bytes.indexOf(0x0a, thirdNl + 1);

    const decoder = new TextDecoder();
    const envHeader = JSON.parse(decoder.decode(bytes.slice(0, firstNl)));
    const eventHeader = JSON.parse(decoder.decode(bytes.slice(firstNl + 1, secondNl)));
    const eventBytes = bytes.slice(secondNl + 1, thirdNl);
    const eventBody = JSON.parse(decoder.decode(eventBytes));
    const attachmentHeader = JSON.parse(decoder.decode(bytes.slice(thirdNl + 1, fourthNl)));
    const attachmentPayload = bytes.slice(fourthNl + 1, fourthNl + 1 + attachmentHeader.length);

    expect(envHeader.event_id).toBe("0123456789abcdef0123456789abcdef");
    expect(eventHeader.type).toBe("feedback");
    // UTF-8 byte length MUST exceed JS UTF-16 code unit length for Serto characters
    expect(eventHeader.length).toBe(eventBytes.byteLength);
    expect(eventHeader.length).toBeGreaterThan(decoder.decode(eventBytes).length);

    expect(eventBody.type).toBe("feedback");
    expect(eventBody.event_id).toBe("0123456789abcdef0123456789abcdef");
    expect(eventBody.platform).toBe("javascript");
    expect(eventBody.release).toBe("zayto@1.0.0");
    expect(eventBody.environment).toBe("production");
    expect(eventBody.breadcrumbs).toBeUndefined();
    expect(eventBody.contexts.feedback).toEqual({
      name: "Zayto (language)",
      message: `[LANGUAGE] ${sertoMessage}`,
    });
    expect(eventBody.tags.sentence_id).toBe("s_u03_34ee3f181d");
    expect(eventBody.tags.step_type).toBe("dialogue_listen");
    expect(eventBody.tags.word_id).toBeUndefined();

    expect(attachmentHeader).toEqual({
      type: "attachment",
      length: jpegBytes.byteLength,
      filename: "zayto-feedback-fb_serto.jpg",
      content_type: "image/jpeg",
    });
    expect(Array.from(attachmentPayload)).toEqual(Array.from(jpegBytes));
  });

  test("postFeedbackEnvelope uses query auth without X-Sentry-Auth and throws on non-2xx", async () => {
    const mockFetch = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = mockFetch as unknown as typeof fetch;

    await postFeedbackEnvelope(
      "https://abc123@o1.ingest.de.sentry.io/456789",
      {
        id: "fb_http_1",
        category: "bug",
        message: "Testmelding",
        route: "/",
        context: null,
        breadcrumbs: [{ ts: 1000, kind: "navigation", screen: "/", action: "screen_view" }],
        screenshotBytes: null,
      },
      { environment: "production", release: "zayto@1.0.0" }
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(
      "https://o1.ingest.de.sentry.io/api/456789/envelope/?sentry_key=abc123&sentry_version=7"
    );
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/x-sentry-envelope" });
    expect(init.headers["X-Sentry-Auth"]).toBeUndefined();
    expect(init.body).toBeInstanceOf(ArrayBuffer);

    const parsed = parseEnvelopeText(new Uint8Array(init.body as ArrayBuffer));
    expect(parsed.itemBody.breadcrumbs).toHaveLength(1);

    mockFetch.mockResolvedValueOnce({ ok: false, status: 429 });
    await expect(
      postFeedbackEnvelope(
        "https://abc123@o1.ingest.de.sentry.io/456789",
        {
          id: "fb_http_2",
          category: "bug",
          message: "Rate limited",
          route: "/",
          context: null,
          breadcrumbs: [],
          screenshotBytes: null,
        },
        { environment: "production", release: "zayto@1.0.0" }
      )
    ).rejects.toThrow("HTTP 429");
  });
});
