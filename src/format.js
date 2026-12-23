const fmt = (v) =>
  v == null ? "Unavailable" : new Intl.NumberFormat("en-US").format(v);
const date = (v) =>
  v
    ? new Date(v).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const initial = {
  workspaces: [],
  accounts: [],
  posts: [],
  campaigns: [],
  links: [],
  metrics: [],
  records: [],
};

export { fmt, date, initial };
