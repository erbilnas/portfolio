import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  formatCompactCount,
  formatSocialHoverLabel,
  socialStatForPrimary,
} from "./social-stats";
import en from "../locales/en.json";
import ja from "../locales/ja.json";
import tr from "../locales/tr.json";

const socialLinks = readFileSync(
  new URL("../pages/welcome/SocialLinks.vue", import.meta.url),
  "utf8",
);

describe("social hover counts", () => {
  test("formats compact locale-aware counts", () => {
    expect(formatCompactCount(48, "en-US")).toBe("48");
    expect(formatCompactCount(1200, "en-US")).toBe("1.2K");
  });

  test("appends a live count only when a real GitHub or X stat exists", () => {
    expect(
      formatSocialHoverLabel({
        platformLabel: "GitHub",
        stat: { count: 225, kind: "followers" },
        locale: "en-US",
        followersLabel: "followers",
      }),
    ).toBe("GitHub · 225 followers");
    expect(
      formatSocialHoverLabel({
        platformLabel: "X",
        stat: { count: 1545, kind: "followers" },
        locale: "en-US",
        followersLabel: "followers",
      }),
    ).toBe("X · 1.5K followers");
    expect(
      formatSocialHoverLabel({
        platformLabel: "LinkedIn",
        stat: null,
        locale: "en-US",
        followersLabel: "followers",
      }),
    ).toBe("LinkedIn");
  });

  test("shows counts for GitHub and X only, never for other primary or more links", () => {
    const stats = {
      github: { count: 225, kind: "followers" as const },
      x: { count: 1545, kind: "followers" as const },
    };
    expect(socialStatForPrimary(stats, "github", true)?.count).toBe(225);
    expect(socialStatForPrimary(stats, "x", true)?.count).toBe(1545);
    expect(socialStatForPrimary(stats, "youtube", true)).toBeNull();
    expect(socialStatForPrimary(stats, "steam", true)).toBeNull();
    expect(socialStatForPrimary(stats, "linkedin", true)).toBeNull();
    expect(socialStatForPrimary(stats, "instagram", true)).toBeNull();
    expect(socialStatForPrimary(stats, "github", false)).toBeNull();
    expect(socialLinks).toContain("hoverLabelFor(link, true)");
    expect(socialLinks).toContain("onLinkPointerEnter(link.label)");
    expect(socialLinks).not.toContain("hoverLabelFor(link, false)");
    expect(socialLinks).toContain('id: "github"');
    expect(socialLinks).toContain('id: "x"');
    expect(socialLinks).toContain("primaryLinks");
    expect(socialLinks).toContain("moreLinks");
  });

  test("localizes follower labels without dashes", () => {
    expect(en.welcome.socialFollowers).toBe("followers");
    expect(tr.welcome.socialFollowers).toBe("takipçi");
    expect(ja.welcome.socialFollowers).toBe("フォロワー");
    for (const locale of [en, tr, ja]) {
      expect(locale.welcome.socialFollowers).not.toMatch(/[—–]/);
    }
  });
});
