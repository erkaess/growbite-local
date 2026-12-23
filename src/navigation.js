const groups = [
  [
    "GENERAL",
    [
      ["overview", "Overview", "grid"],
      ["accounts", "Social Accounts", "link"],
    ],
  ],
  [
    "CONTENT",
    [
      ["library", "Content Library", "file"],
      ["composer", "Content Studio", "edit"],
      ["calendar", "Content Calendar", "calendar"],
      ["media", "Media Library", "image"],
      ["queue", "Publishing Planner", "clock"],
    ],
  ],
  [
    "INTELLIGENCE",
    [
      ["analytics", "Analytics", "trend"],
      ["audience", "Audience Insights", "users"],
      ["competitors", "Competitor Research", "search"],
      ["recommendations", "Recommendations", "spark"],
    ],
  ],
  [
    "MARKETING",
    [
      ["campaigns", "Campaigns", "flag"],
      ["traffic", "UTM & Traffic", "activity"],
      ["reports", "Reports", "file"],
    ],
  ],
  [
    "WORKSPACE",
    [
      ["workspaces", "Workspaces", "layers"],
      ["settings", "Settings", "settings"],
    ],
  ],
];
const labels = Object.fromEntries(
  groups.flatMap((g) => g[1].map(([id, title]) => [id, title])),
);
const platforms = [
  "Instagram",
  "LinkedIn",
  "Threads",
  "Facebook",
  "TikTok",
  "YouTube",
  "X",
  "Pinterest",
];

export { groups, labels, platforms };