import { describe, expect, it } from "vitest";

import { detectProvider, inspectMedia } from "../server/media";

describe("MediaFix provider detection", () => {
  it("normalizes a supported URL without its fragment", () => {
    const result = inspectMedia("https://www.vimeo.com/12345#comments");
    expect(result.provider).toBe("vimeo");
    expect(result.url).toBe("https://www.vimeo.com/12345");
  });

  it("recognizes expanded social and media hosts", () => {
    expect(detectProvider("https://www.facebook.com/watch/123").provider).toBe("facebook");
    expect(detectProvider("https://www.reddit.com/r/videos/comments/abc").provider).toBe("reddit");
    expect(detectProvider("https://soundcloud.com/artist/track").provider).toBe("soundcloud");
  });

  it("rejects unsupported hosts before download", () => {
    expect(() => detectProvider("https://example.com/video.mp4")).toThrow("غير مدعوم");
  });
});
