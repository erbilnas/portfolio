import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { bots } from "../constants/bots";
import en from "../locales/en.json";
import ja from "../locales/ja.json";
import tr from "../locales/tr.json";
import {
  BOT_CATEGORY_IDS,
  BOT_CLUSTER_IDS,
  BOT_IDS,
  GUARDRAIL_IDS,
  HANDOFF_STEP_IDS,
} from "../types/bots";
import {
  BOT_GRAPH_EDGES,
  BOT_MEMORY_ID,
  botClusterOf,
  botNeighbors,
  botsInCategory,
  botsInCluster,
  busBranchPath,
  busPath,
  connectorPath,
  sideApproachPath,
  sideBranchPath,
  sideDropPath,
  edgeTouchesBot,
  peerRailPath,
  filterBots,
  getBotById,
  isBotClusterId,
  isBotFilterId,
  isBotId,
  parseBotRouteQuery,
  resolveSelectedBotId,
} from "./bots";

const locales = { en, tr, ja } as const;

const PRIVATE_PATTERNS = [
  /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i,
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bsk-[A-Za-z0-9]{16,}\b/,
  /\bBearer\s+[A-Za-z0-9._-]{12,}\b/i,
];

describe("bots catalog", () => {
  test("covers every public bot id exactly once", () => {
    expect(bots.map((bot) => bot.id)).toEqual([...BOT_IDS]);
    expect(new Set(bots.map((bot) => bot.id)).size).toBe(BOT_IDS.length);
  });

  test("assigns every bot to a known category", () => {
    for (const bot of bots) {
      expect(BOT_CATEGORY_IDS).toContain(bot.category);
      expect(bot.handoff.length).toBeGreaterThan(1);
      expect(bot.guardrails.length).toBeGreaterThan(0);
      for (const step of bot.handoff) {
        expect(HANDOFF_STEP_IDS).toContain(step);
      }
      for (const guardrail of bot.guardrails) {
        expect(GUARDRAIL_IDS).toContain(guardrail);
      }
    }
  });
});

describe("filterBots", () => {
  test("returns the full catalog for all", () => {
    expect(filterBots(bots, "all")).toHaveLength(bots.length);
  });

  test("keeps only the requested category", () => {
    const technology = filterBots(bots, "technology");
    expect(technology.map((bot) => bot.id)).toEqual([
      "software-engineer",
      "code-reviewer",
      "site-reliability-engineer",
      "tesla-autopilot",
      "home-assistant",
    ]);
    expect(technology.every((bot) => bot.category === "technology")).toBe(true);
  });
});

describe("getBotById", () => {
  test("finds a known bot and ignores unknown ids", () => {
    expect(getBotById(bots, "code-reviewer")?.category).toBe("technology");
    expect(getBotById(bots, "hr")?.category).toBe("management");
    expect(getBotById(bots, "second-brain")?.category).toBe("management");
    expect(getBotById(bots, "tutor")?.category).toBe("operation");
    expect(getBotById(bots, "missing")).toBeUndefined();
    expect(getBotById(bots, null)).toBeUndefined();
  });
});

describe("resolveSelectedBotId", () => {
  test("keeps the current selection when it stays visible", () => {
    expect(resolveSelectedBotId(bots, "technology", "code-reviewer")).toBe(
      "code-reviewer",
    );
  });

  test("falls back when the filter hides the current selection", () => {
    expect(resolveSelectedBotId(bots, "finance", "software-engineer")).toBe(
      "finance-manager",
    );
  });

  test("prefers the chief of staff on the unfiltered catalog", () => {
    expect(resolveSelectedBotId(bots, "all", null)).toBe("chief-of-staff");
  });
});

describe("parseBotRouteQuery", () => {
  test("reads category and agent query values", () => {
    expect(parseBotRouteQuery({ category: "technology" })).toEqual({
      filter: "technology",
      agent: null,
    });
    expect(parseBotRouteQuery({ agent: "software-engineer" })).toEqual({
      filter: "all",
      agent: "software-engineer",
    });
    expect(parseBotRouteQuery({ category: ["finance"] })).toEqual({
      filter: "finance",
      agent: null,
    });
    expect(parseBotRouteQuery({ category: "nope", agent: "secret" })).toEqual({
      filter: "all",
      agent: null,
    });
  });

  test("maps the legacy shared category to management", () => {
    expect(parseBotRouteQuery({ category: "shared" })).toEqual({
      filter: "management",
      agent: null,
    });
  });
});

describe("id guards", () => {
  test("accepts only known filter and bot ids", () => {
    expect(isBotFilterId("management")).toBe(true);
    expect(isBotFilterId("all")).toBe(true);
    expect(isBotFilterId("shared")).toBe(false);
    expect(isBotFilterId("ops")).toBe(false);
    expect(isBotId("owner")).toBe(true);
    expect(isBotId("bc-secret")).toBe(false);
  });
});

describe("botsInCategory", () => {
  test("groups leadership as owner then chief of staff", () => {
    expect(botsInCategory(bots, "leadership").map((bot) => bot.id)).toEqual([
      "owner",
      "chief-of-staff",
    ]);
  });
});

describe("bot architecture graph", () => {
  test("places every specialist in exactly one home cluster", () => {
    const clustered = BOT_CLUSTER_IDS.flatMap((cluster) => botsInCluster(cluster));
    expect(new Set(clustered).size).toBe(clustered.length);
    expect(clustered).not.toContain("owner");
    expect(clustered).not.toContain("chief-of-staff");
    expect(botsInCluster("management")).toEqual([
      "hr",
      "bot-advisor",
      "persistent-bot-memory",
      "usage-optimizer",
      "second-brain",
    ]);
    expect(botsInCluster("operation")).toEqual([
      "community-manager",
      "family-care",
      "game-scout",
      "travel-agency",
      "health-care",
      "tutor",
    ]);

    for (const id of BOT_IDS) {
      if (id === "owner" || id === "chief-of-staff") {
        expect(botClusterOf(id)).toBeNull();
        continue;
      }
      expect(botClusterOf(id)).not.toBeNull();
    }
  });

  test("routes owner to chief of staff, then into the four clusters", () => {
    expect(
      BOT_GRAPH_EDGES.some(
        (edge) =>
          edge.kind === "command" &&
          edge.from === "owner" &&
          edge.to === "chief-of-staff",
      ),
    ).toBe(true);

    for (const cluster of BOT_CLUSTER_IDS) {
      for (const member of botsInCluster(cluster)) {
        expect(
          BOT_GRAPH_EDGES.some(
            (edge) =>
              edge.kind === "command" &&
              edge.from === "chief-of-staff" &&
              edge.to === member,
          ),
        ).toBe(true);
      }
    }
  });

  test("keeps the technology peer chain and shared memory links", () => {
    expect(botNeighbors("software-engineer")).toEqual(
      expect.arrayContaining([
        "chief-of-staff",
        "site-reliability-engineer",
        "code-reviewer",
        BOT_MEMORY_ID,
      ]),
    );
    expect(botNeighbors("site-reliability-engineer")).toContain(
      "software-engineer",
    );
    expect(botNeighbors("code-reviewer")).toContain("software-engineer");

    for (const id of BOT_IDS) {
      if (id === BOT_MEMORY_ID) continue;
      expect(botNeighbors(id)).toContain(BOT_MEMORY_ID);
    }
  });

  test("highlights only edges that touch the selected bot", () => {
    const selected = BOT_GRAPH_EDGES.filter((edge) =>
      edgeTouchesBot(edge, "code-reviewer"),
    );
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.every((edge) => edgeTouchesBot(edge, "code-reviewer"))).toBe(
      true,
    );
    expect(edgeTouchesBot(selected[0]!, null)).toBe(false);
  });

  test("builds an orthogonal connector path between two points", () => {
    expect(connectorPath({ x: 10, y: 20 }, { x: 40, y: 80 })).toBe(
      "M 10.0 20.0 L 10.0 50.0 L 40.0 50.0 L 40.0 80.0",
    );
    expect(connectorPath({ x: 12, y: 8 }, { x: 12.4, y: 40 })).toBe(
      "M 12.0 8.0 L 12.4 40.0",
    );
    expect(busPath({ x: 50, y: 10 }, { x: 90, y: 70 }, 40)).toBe(
      "M 50.0 10.0 L 50.0 40.0 L 90.0 40.0 L 90.0 70.0",
    );
    expect(busBranchPath({ x: 50, y: 40 }, { x: 90, y: 70 })).toBe(
      "M 50.0 40.0 L 90.0 40.0 L 90.0 70.0",
    );
    expect(sideBranchPath({ x: 50, y: 40 }, { x: 90, y: 70 }, 12)).toBe(
      "M 50.0 40.0 L 12.0 40.0 L 12.0 70.0 L 90.0 70.0",
    );
    expect(sideApproachPath({ x: 50, y: 40 }, { x: 90, y: 70 }, 12)).toBe(
      "M 50.0 40.0 L 12.0 40.0 L 12.0 58.0 L 90.0 58.0 L 90.0 70.0",
    );
    expect(sideDropPath({ x: 50, y: 10 }, { x: 90, y: 70 }, 40, 12)).toBe(
      "M 50.0 10.0 L 50.0 40.0 L 12.0 40.0 L 12.0 70.0 L 90.0 70.0",
    );
    expect(
      peerRailPath(
        { x: 40, y: 20, left: 24 },
        { x: 40, y: 80, left: 24 },
      ),
    ).toBe("M 24.0 20.0 L 12.0 20.0 L 12.0 80.0 L 24.0 80.0");
    expect(
      peerRailPath(
        { x: 40, y: 20, left: 24, right: 80 },
        { x: 40, y: 80, left: 24, right: 80 },
        "right",
      ),
    ).toBe("M 80.0 20.0 L 92.0 20.0 L 92.0 80.0 L 80.0 80.0");
    expect(isBotClusterId("management")).toBe(true);
    expect(isBotClusterId("leadership")).toBe(false);
  });
});

describe("welcome teaser", () => {
  test("keeps Visitor Wave and drops the bots link from Welcome", () => {
    const welcome = readFileSync(
      new URL("../pages/welcome/Welcome.vue", import.meta.url),
      "utf8",
    );
    expect(welcome).toContain("VisitorWave");
    expect(welcome).not.toContain('to="/bots"');
    expect(welcome).not.toContain("bots.openBots");
  });
});

describe("architecture connectors", () => {
  test("uses compact user-space arrowheads that stop short of nodes", () => {
    const board = readFileSync(
      new URL("../components/bots/BotArchitectureBoard.vue", import.meta.url),
      "utf8",
    );
    expect(board).toContain('markerUnits="userSpaceOnUse"');
    expect(board).not.toContain('markerUnits="strokeWidth"');
    expect(board).toContain("BOT_EDGE_GAP");
    expect(board).toContain("sideApproachPath");
  });
});

describe("navbar team entry", () => {
  test("keeps one home jump with the robot icon and no /bots navbar item", () => {
    const navigation = readFileSync(
      new URL("../composables/navbar/use-navbar-navigation.ts", import.meta.url),
      "utf8",
    );
    const mobile = readFileSync(
      new URL("../components/navbar/NavbarMobile.vue", import.meta.url),
      "utf8",
    );
    const desktop = readFileSync(
      new URL("../components/navbar/NavbarDesktop.vue", import.meta.url),
      "utf8",
    );

    expect(navigation).toContain("m.Bot");
    expect(navigation).not.toContain("m.Network");
    expect(navigation).toContain('id: "ai-team"');
    expect(mobile).not.toContain("navigateTo('/bots')");
    expect(mobile).not.toContain('to="/bots"');
    expect(desktop).toContain("bottom-[max(1.25rem,env(safe-area-inset-bottom))]");
    expect(mobile).toContain("bottom-[max(1.25rem,env(safe-area-inset-bottom))]");
    expect(mobile).toContain("!flex w-full");
  });
});

describe("public copy", () => {
  test("localizes every bot, step, and guardrail in en, tr, and ja", () => {
    for (const [locale, messages] of Object.entries(locales)) {
      const copy = messages.bots;
      expect(copy.seoTitle.length).toBeGreaterThan(0);
      expect(copy.seoDescription.length).toBeGreaterThan(0);
      expect(copy.home.title, `${locale} home title`).toBeTruthy();
      expect(copy.home.lead, `${locale} home lead`).toBeTruthy();
      expect(copy.home.lead.endsWith("."), `${locale} home lead period`).toBe(
        false,
      );
      expect(
        messages.guestbook.description.endsWith("."),
        `${locale} guestbook description period`,
      ).toBe(false);
      expect(copy.home.openAgent, `${locale} home open`).toBeTruthy();
      expect(copy.home.peers, `${locale} home peers`).toBeTruthy();
      expect(messages.nav.aiTeam, `${locale} nav aiTeam`).toBeTruthy();
      expect(copy.title, `${locale} bots title`).toBeTruthy();
      expect(copy.backHome, `${locale} back home`).toBeTruthy();

      for (const cluster of BOT_CLUSTER_IDS) {
        expect(
          copy.home.clusters[cluster],
          `${locale} cluster ${cluster}`,
        ).toBeTruthy();
      }

      for (const id of BOT_IDS) {
        const agent = copy.agents[id];
        expect(agent?.name, `${locale} ${id} name`).toBeTruthy();
        expect(agent?.role, `${locale} ${id} role`).toBeTruthy();
        expect(agent?.responsibility, `${locale} ${id} responsibility`).toBeTruthy();
      }

      for (const step of HANDOFF_STEP_IDS) {
        expect(copy.steps[step], `${locale} step ${step}`).toBeTruthy();
      }

      for (const guardrail of GUARDRAIL_IDS) {
        expect(copy.guardrails[guardrail], `${locale} guardrail ${guardrail}`).toBeTruthy();
      }
    }
  });

  test("renames the public team labels to Team in English", () => {
    expect(en.nav.aiTeam).toBe("Team");
    expect(en.nav.bots).toBe("Team");
    expect(en.commandPalette.openBots).toBe("Team");
    expect(en.bots.home.title).toBe("Team");
    expect(en.bots.title).toBe("Team");
    expect(en.bots.backHome).toBe("Back to Home");
    expect(en.bots.home.diagramLabel).toBe("Team architecture");
    expect(en.bots.home.lead).toBe("How my personal AI team is organized");
    expect(en.guestbook.description).toBe("Leave a quick note before you go");
    expect(en.bots.home.slideToView).toBe("Slide to view");
    expect(tr.bots.home.slideToView).toBeTruthy();
    expect(ja.bots.home.slideToView).toBeTruthy();
    expect(en.commandPalette.title).toBe("Command Palette");
    expect(en.commandPalette.open).toBe("Command Palette");
    expect(en.projects.caseStudy.visit).toBe("Visit");
    expect(tr.projects.caseStudy.visit).toBe("Ziyaret Et");
    expect(ja.projects.caseStudy.visit).toBe("サイトを開く");
    expect(JSON.stringify(locales)).not.toContain("Live Demo");
    expect(JSON.stringify(locales)).not.toContain("Command palette");
    expect(JSON.stringify(en)).not.toContain("AI Team");
    expect(JSON.stringify(en)).not.toContain('"My Team"');
    expect(JSON.stringify(en)).not.toContain("My Agent Team");
    expect(tr.nav.aiTeam).toBe("Ekip");
    expect(ja.nav.aiTeam).toBe("チーム");
  });

  test("drops the team link from the footer copyright line", () => {
    const copyright = readFileSync(
      new URL("../pages/footer/Copyright.vue", import.meta.url),
      "utf8",
    );
    expect(copyright).toContain('t("footer.copyright.madeWith")');
    expect(copyright).not.toContain('to="/bots"');
    expect(copyright).not.toContain("bots.openBots");
  });

  test("drops retired roster names from public bot copy", () => {
    const retired = [
      "Bot Advisor and HR",
      "CEO",
      "CTO",
      "COO",
      "CFO",
      "Head of Investment",
      "Portfolio Manager",
      "Senior Staff Engineer",
    ];
    const blobs = [
      JSON.stringify(bots),
      ...Object.values(locales).map((messages) => JSON.stringify(messages.bots)),
    ];
    for (const blob of blobs) {
      for (const name of retired) {
        expect(blob).not.toContain(name);
      }
    }
  });

  test("keeps public bot copy free of secrets and private identifiers", () => {
    const blobs = Object.values(locales).map((messages) =>
      JSON.stringify(messages.bots),
    );
    blobs.push(JSON.stringify(bots));

    for (const blob of blobs) {
      for (const pattern of PRIVATE_PATTERNS) {
        expect(blob).not.toMatch(pattern);
      }
    }
  });
});
