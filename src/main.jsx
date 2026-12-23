import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { groups, labels, platforms } from "./navigation.js";
import { fmt, date, initial } from "./format.js";
import { Offline, request, exportBackup, importBackup, imageFile } from "./api.js";
import {
  Icon,
  Btn,
  Panel,
  Empty,
  Badge,
  Table,
  Modal,
  FormModal,
} from "./components.jsx";
import { Composer, Growth, Calendar, downloadCSV } from "./screens.jsx";
import "./style.css";
function App() {
  const [loading, L] = useState(true),
    [retrying, RT] = useState(false),
    [offline, O] = useState(false),
    [state, D] = useState(initial),
    [route, R] = useState(location.hash.slice(1) || "overview"),
    [workspace, W] = useState(""),
    [modal, M] = useState(null),
    [notice, N] = useState(""),
    [collapsed, C] = useState(false),
    [mobile, MB] = useState(false),
    [search, Q] = useState(""),
    [dark, DK] = useState(() => { try { return localStorage.getItem("growbite:theme") === "dark"; } catch { return false; } }),
    [edit, ED] = useState(null);
  const navigate = (p) => {
    location.hash = p;
    R(p);
    MB(false);
    Q("");
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const h = () => R(location.hash.slice(1) || "overview");
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("growbite:theme", dark ? "dark" : "light"); } catch {}
  }, [dark]);
  async function refresh() {
    try {
      const s = await request("/state");
      D(s);
      W((v) =>
        s.workspaces.some((w) => w.id === v) ? v : s.workspaces[0]?.id || "",
      );
      O(false);
      return s;
    } catch (e) {
      if (e instanceof Offline) O(true);
      
      throw e;
    }
  }
  async function connect() {
    RT(true);
    try { await refresh(); }
    catch (e) { O(true); }
    finally { L(false); RT(false); }
  }
  useEffect(() => {
    connect();
    const onFocus = () => refresh().catch(() => {});
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);
  const backupControls = (
    <div className="row-actions">
      <Btn kind="secondary" onClick={() => action(exportBackup)}>Export JSON</Btn>
      <Btn kind="secondary" onClick={() => document.getElementById("backup-file").click()}>Import JSON</Btn>
    </div>
  );
  async function restore(file) {
    if (!file) return;
    if (!confirm("Replace all local workspaces and content with this backup? Export your current data first.")) return;
    await action(async () => { await importBackup(file); ED(null); await refresh(); N("Backup restored."); });
  }
  async function change(path, data, method = "POST") {
    try {
      await request(path, method, data);
      await refresh();
      N("Changes saved.");
      setTimeout(() => N(""), 3500);
    } catch (e) {
      if (e instanceof Offline) O(true);
      
      throw e;
    }
  }
  const ws = state.workspaces.find((w) => w.id === workspace),
    accounts = state.accounts.filter((a) => a.workspaceId === workspace),
    posts = state.posts.filter((p) => p.workspaceId === workspace),
    campaigns = state.campaigns.filter((c) => c.workspaceId === workspace),
    links = state.links.filter((l) => l.workspaceId === workspace),
    records = state.records.filter((r) => r.workspaceId === workspace),
    metrics = state.metrics.filter((m) =>
      accounts.some((a) => a.id === m.accountId),
    );
  const accountName = (id) =>
    accounts.find((a) => a.id === id)?.name || "Disconnected account";
  const platformName = (id) =>
    accounts.find((a) => a.id === id)?.platform || "—";
  const matches = (v) =>
    JSON.stringify(v).toLowerCase().includes(search.toLowerCase());
  const createWorkspace = (w) =>
    M({
      title: w ? "Edit workspace" : "Create workspace",
      defaults: w || {
        name: "",
        industry: "",
        timezone: "Asia/Jakarta",
        brandVoice: "",
      },
      fields: [
        { label: "Workspace name", name: "name", required: true },
        { label: "Industry", name: "industry" },
        { label: "IANA timezone", name: "timezone", required: true },
        { label: "Brand voice", name: "brandVoice", type: "textarea" },
      ],
      submit: (v) => change("/workspaces", v),
    });
  const connectAccount = (a) =>
    M({
      title: a ? "Edit social account" : "Add social account",
      defaults: a || { platform: "LinkedIn", name: "", profileUrl: "" },
      fields: [
        {label: "Platform", name: "platform", options: platforms},
        {label: "Account name or handle", name: "name", required: true},
        {label: "Profile URL (optional)", name: "profileUrl", type: "url"},
      ],
      submit: (v) => change("/accounts", {...v, workspaceId: workspace}),
    });
  const recordMetrics = a => M({
    title: "Record audience metrics",
    defaults: { date: new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10), followers: a.followers ?? "", reach: a.reach ?? "", engagement: a.engagement ?? "" },
    fields: [
      {label:"Snapshot date",name:"date",type:"date",required:true},
      {label:"Followers",name:"followers",type:"number",required:true},
      {label:"Reach (optional)",name:"reach",type:"number"},
      {label:"Engagement count (optional)",name:"engagement",type:"number"},
    ],
    submit: v => change("/accounts/"+a.id+"/metrics",v),
  });
  const publishTargets = {LinkedIn:"https://www.linkedin.com/feed/",Instagram:"https://www.instagram.com/",Threads:"https://www.threads.com/",Facebook:"https://www.facebook.com/",TikTok:"https://www.tiktok.com/upload",YouTube:"https://studio.youtube.com/",X:"https://x.com/compose/post",Pinterest:"https://www.pinterest.com/pin-creation-tool/"};
  async function copyCaption(p) {
    await action(async () => { await navigator.clipboard.writeText(p.caption); N("Caption copied. Open the platform and publish manually."); });
  }
  const confirmPublished = p => M({
    title:"Confirm manual publication",
    defaults:{remoteId:""},
    fields:[{label:"Published post URL (optional)",name:"remoteId",type:"url"}],
    submit: v => change("/posts/"+p.id+"/published",v),
  });
  const createCampaign = (c) =>
    M({
      title: c ? "Edit campaign" : "Create campaign",
      defaults: c || {
        name: "",
        objective: "",
        start: "",
        end: "",
        status: "Draft",
      },
      fields: [
        { label: "Campaign name", name: "name", required: true },
        { label: "Objective", name: "objective", type: "textarea" },
        { label: "Start date", name: "start", type: "date" },
        { label: "End date", name: "end", type: "date" },
        {
          label: "Status",
          name: "status",
          options: ["Draft", "Active", "Paused", "Completed"],
        },
      ],
      submit: (v) => change("/campaigns", { ...v, workspaceId: workspace }),
    });
  const createLink = () =>
    M({
      title: "Create tracking link",
      defaults: {
        name: "",
        destination: "",
        source: "Instagram",
        campaignId: "",
      },
      fields: [
        { label: "Name", name: "name", required: true },
        {
          label: "HTTPS destination URL",
          name: "destination",
          type: "url",
          required: true,
        },
        { label: "Source", name: "source", options: platforms },
        {
          label: "Campaign",
          name: "campaignId",
          options: [
            { value: "", label: "None" },
            ...campaigns.map((c) => ({ value: c.id, label: c.name })),
          ],
        },
      ],
      submit: (v) => change("/links", { ...v, workspaceId: workspace }),
    });
  const createRecord = (kind, title, valueLabel) =>
    M({
      title,
      defaults: { name: "", value: "" },
      fields: [
        { label: "Name", name: "name", required: true },
        {
          label: valueLabel,
          name: "value",
          required: true,
          type: kind === "asset" ? "url" : "textarea",
        },
      ],
      submit: (v) => change("/records", { ...v, workspaceId: workspace, kind }),
    });
  const action = async (fn) => {
    try {
      await fn();
    } catch (e) {
      if (e instanceof Offline) O(true); else N(e.message);
    }
  };
  const remove = (path, name) => {
    if (window.confirm("Remove " + name + "?"))
      action(() => change(path, undefined, "DELETE"));
  };
  const newContent = () => {
    ED(null);
    navigate("composer");
  };
  const dataRows = (arr) =>
    arr.filter(matches).map((p) => [
      <div>
        <b>{p.title}</b>
        <small>{p.caption.slice(0, 70)}</small>
      </div>,
      platformName(p.accountId),
      accountName(p.accountId),
      date(p.scheduledAt || p.publishedAt),
      <Badge value={p.status} />,
      <div className="row-actions">
        {["Draft", "Ready", "Scheduled"].includes(p.status) && (
          <Btn
            kind="secondary small"
            onClick={() => {
              ED(p);
              navigate("composer");
            }}
          >
            Edit
          </Btn>
        )}
        {["Scheduled","Ready"].includes(p.status) && (
          <Btn
            kind="secondary small"
            onClick={() =>
              action(() => change("/posts/" + p.id + "/cancel", {}))
            }
          >
            Cancel
          </Btn>
        )}
        {["Draft","Ready","Scheduled","Failed"].includes(p.status) && <>
          <Btn kind="secondary small" onClick={() => copyCaption(p)}>Copy caption</Btn>
          <a className="btn secondary small" href={publishTargets[platformName(p.accountId)]} target="_blank" rel="noopener noreferrer">Open platform</a>
          {p.mediaUrl?.startsWith("https://") && <a className="btn secondary small" href={p.mediaUrl} target="_blank" rel="noopener noreferrer">Open media</a>}
          {p.mediaUrl?.startsWith("data:image/") && <a className="btn secondary small" href={p.mediaUrl} download={"growbite-image."+p.mediaUrl.split("/")[1].split(";")[0]}>Download image</a>}
          <Btn kind="secondary small" onClick={() => confirmPublished(p)}>Mark published</Btn>
        </>}
        {p.status === "Published" && p.remoteId && <a href={p.remoteId} target="_blank" rel="noopener noreferrer">View post</a>}
        {(

          <Btn
            kind="secondary small"
            onClick={() => remove("/posts/" + p.id, p.title)}
          >
            Remove
          </Btn>
        )}
      </div>,
    ]);
  const followers = accounts.filter((a) => a.followers != null);
  const clicks = links.some(l=>l.clicks!==null) ? links.reduce((n,l)=>n+(l.clicks??0),0) : null;
  const statusCounts = ["Published", "Scheduled", "Ready", "Draft", "Cancelled"].map(
    (k) => [k, posts.filter((p) => p.status === k).length],
  );
  const statCards = (
    <div className="stats">
      {[
        ["Social accounts", accounts.length],
        [
          "Known followers",
          followers.length
            ? followers.reduce((n, a) => n + a.followers, 0)
            : null,
        ],
        ["Recorded clicks", clicks],
        [
          "Published posts",
          posts.filter((p) => p.status === "Published").length,
        ],
      ].map(([name, value]) => (
        <div className="stat" key={name}>
          <span>{name}</span>
          <strong>{fmt(value)}</strong>
          <small>
            {name === "Known followers"
              ? "Recorded accounts only"
              : "Current workspace"}
          </small>
        </div>
      ))}
    </div>
  );
  const heading = (title, desc, btn) => (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {btn}
    </div>
  );
  const blocked = (title, desc) => (
    <>
      {heading(title, desc)}
      <Panel>
        <Empty text="This section is unavailable in the local edition." />
      </Panel>
    </>
  );
  let page;
  if (route === "workspaces" || (!ws && route !== "settings")) {
    page = (
      <>
        {heading(
          "Workspaces",
          "Manage distinct brands and personal accounts.",
          <Btn onClick={() => createWorkspace()}>+ Create workspace</Btn>,
        )}
        <div className="workspace-grid">
          {state.workspaces.map((w) => (
            <Panel key={w.id}>
              <div className="workspace-card">
                <div className="avatar">{w.name.slice(0, 2).toUpperCase()}</div>
                <h2>{w.name}</h2>
                <p>
                  {w.industry || "Workspace"} · {w.timezone}
                </p>
                <div className="row-actions">
                  <Btn
                    onClick={() => {
                      W(w.id);
                      navigate("overview");
                    }}
                  >
                    Open workspace
                  </Btn>
                  <Btn kind="secondary" onClick={() => createWorkspace(w)}>
                    Edit
                  </Btn>
                </div>
              </div>
            </Panel>
          ))}
        </div>
        {!state.workspaces.length && (
          <Panel>
            <Empty
              text="Create your first workspace to organize accounts and content."
              action={
                <Btn onClick={() => createWorkspace()}>Create workspace</Btn>
              }
            />
          </Panel>
        )}
      </>
    );
  } else if (route === "overview") {
    page = (
      <>
        {heading(
          ws?.name || "Overview",
          "Consolidated publishing and growth performance.",
          <Btn onClick={newContent}>+ Create content</Btn>,
        )}
        <div className="filterbar">
          <Badge value="Local workspace" />
          <span>{accounts.length} social accounts</span>
          <Btn kind="secondary small" onClick={() => action(refresh)}>
            Refresh data
          </Btn>
        </div>
        {statCards}
        <div className="two-col">
          <Panel title="Audience growth">
            <Growth metrics={metrics} accounts={accounts} />
          </Panel>
          <Panel
            title="Publishing activity"
            action={<a href="#queue">View queue →</a>}
          >
            {statusCounts.map(([k, v]) => (
              <div className="status-line" key={k}>
                <Badge value={k} />
                <b>{v}</b>
              </div>
            ))}
          </Panel>
        </div>
        <Panel
          title="Content performance"
          action={<a href="#library">View content →</a>}
        >
          <Table
            headers={[
              "Content",
              "Platform",
              "Account",
              "Date",
              "Status",
              "Actions",
            ]}
            rows={dataRows(posts.slice().reverse().slice(0, 5))}
          />
        </Panel>
        <div className="two-col equal">
          <Panel
            title="Upcoming content"
            action={<a href="#calendar">Open calendar →</a>}
          >
            {posts.filter((p) => p.status === "Scheduled").length ? (
              posts
                .filter((p) => p.status === "Scheduled")
                .map((p) => (
                  <div className="status-line" key={p.id}>
                    <b>{p.title}</b>
                    <span>{date(p.scheduledAt)}</span>
                  </div>
                ))
            ) : (
              <Empty
                text="No upcoming publications."
                action={
                  <Btn kind="secondary" onClick={newContent}>
                    Plan content
                  </Btn>
                }
              />
            )}
          </Panel>
          <Panel
            title="Traffic overview"
            action={<a href="#traffic">Track links →</a>}
          >
            <div className="big">{fmt(clicks)}</div>
            <p className="muted">
              Manually recorded clicks. Not the same as confirmed visits or sales.
            </p>
          </Panel>
        </div>
      </>
    );
  } else if (route === "accounts") {
    page = (
      <>
        {heading(
          "Social accounts",
          "Add public social profiles for planning and manual performance tracking.",
          <Btn onClick={() => connectAccount()}>+ Add account</Btn>,
        )}
        <div className="notice">
          Profiles are saved on this device. No access tokens, passwords, or live platform connections are required.
        </div>
        <Panel title="Your accounts">
          <Table
            headers={[
              "Platform",
              "Account",
              "Mode",
              "Followers",
              "Last recorded",
              "Actions",
            ]}
            rows={accounts.filter(matches).map((a) => [
              a.platform,
              a.profileUrl ? <a href={a.profileUrl} target="_blank" rel="noopener noreferrer">{a.name}</a> : <b>{a.name}</b>,
              <Badge value={a.status} />,
              fmt(a.followers),
              date(a.syncedAt),
              <div className="row-actions">
                <Btn kind="secondary small" onClick={() => recordMetrics(a)}>Record metrics</Btn>
                <Btn kind="secondary small" onClick={() => connectAccount(a)}>Edit</Btn>
                <Btn kind="secondary small" onClick={() => remove("/accounts/"+a.id,a.name)}>Remove</Btn>
              </div>,
            ])}
          />
        </Panel>
        <Panel title="Supported profile types">
          <div className="integration-grid">{platforms.map(p => <div className="integration" key={p}><b>{p}</b><Badge value="Manual workflow"/><p>Plan content and record metrics.</p></div>)}</div>
        </Panel>
      </>
    );
  } else if (route === "composer") {
    page = (
      <>
        {heading(
          "Content studio",
          "Write independent variants for every selected account.",
        )}
        <Composer
          key={workspace + String(edit?.id)}
          accounts={accounts}
          campaigns={campaigns}
          ws={workspace}
          edit={edit}
          submit={async (b) => {
            await change("/posts", b);
            ED(null);
            navigate("library");
          }}
          connect={() => connectAccount()}
          onOffline={() => O(true)}
        />
      </>
    );
  } else if (route === "library" || route === "queue") {
    const arr =
      route === "queue" ? posts.filter((p) => p.status !== "Draft") : posts;
    page = (
      <>
        {heading(
          labels[route],
          route === "queue"
            ? "Review planned posts and confirm publication after posting manually."
            : "Organize drafts, schedules and published posts.",
          <Btn onClick={newContent}>+ Create content</Btn>,
        )}
        <Panel>
          <Table
            headers={[
              "Content",
              "Platform",
              "Account",
              "Scheduled / published",
              "Status",
              "Actions",
            ]}
            rows={dataRows(arr)}
          />
        </Panel>
        {route === "queue" && (
          <Panel title="Publication issues">
            {arr
              .filter((p) => p.Error || p.error)
              .map((p) => (
                <div key={p.id} className="notice">
                  {p.title}: {p.error || p.Error}
                </div>
              ))}
            <p className="muted">
              Scheduled posts are reminders only. Growbite does not upload content automatically.
            </p>
          </Panel>
        )}
      </>
    );
  } else if (route === "calendar") {
    page = (
      <>
        {heading(
          "Content calendar",
          "Plan and review scheduled content.",
          <Btn onClick={newContent}>+ Schedule content</Btn>,
        )}
        <Calendar posts={posts} />
      </>
    );
  } else if (route === "analytics" || route === "audience") {
    page = (
      <>
        {heading(
          labels[route],
          "Metrics are manually recorded from your platform analytics.",
          <Btn kind="secondary" onClick={() => action(refresh)}>
            Refresh
          </Btn>,
        )}
        {statCards}
        <Panel title="Follower history">
          <Growth metrics={metrics} accounts={accounts} />
        </Panel>
        <Panel title="Account performance">
          <Table
            headers={[
              "Account",
              "Platform",
              "Followers",
              "Reach",
              "Engagement",
              "Last recorded",
            ]}
            rows={accounts.map((a) => [
              a.name,
              a.platform,
              fmt(a.followers),
              fmt(a.reach),
              fmt(a.engagement),
              date(a.syncedAt),
            ])}
          />
        </Panel>
        <p className="muted">
          Record snapshots from the official platform dashboards. Reach and engagement counts are optional and not fetched automatically.
        </p>
      </>
    );
  } else if (route === "campaigns") {
    page = (
      <>
        {heading(
          "Campaigns",
          "Organize marketing activities and associate content with campaigns.",
          <Btn onClick={() => createCampaign()}>+ Create campaign</Btn>,
        )}
        <Panel>
          <Table
            headers={[
              "Campaign",
              "Objective",
              "Start",
              "End",
              "Status",
              "Content",
              "Recorded clicks",
              "Actions",
            ]}
            rows={campaigns.filter(matches).map((c) => [
              <b>{c.name}</b>,
              c.objective,
              c.start || "—",
              c.end || "—",
              <Badge value={c.status} />,
              posts.filter((p) => p.campaignId === c.id).length,
              fmt(links.some(l=>l.campaignId===c.id&&l.clicks!==null)?links.filter(l=>l.campaignId===c.id).reduce((n,l)=>n+(l.clicks??0),0):null),
              <Btn kind="secondary small" onClick={() => createCampaign(c)}>
                Edit
              </Btn>,
            ])}
          />
        </Panel>
      </>
    );
  } else if (route === "traffic") {
    page = (
      <>
        {heading(
          "Traffic tracking",
          "Build UTM links and record traffic metrics from your analytics tools.",
          <Btn onClick={createLink}>+ Create tracking link</Btn>,
        )}
        <div className="stats">
          <div className="stat">
            <span>Recorded clicks</span>
            <strong>{fmt(clicks)}</strong>
          </div>
          <div className="stat">
            <span>Active links</span>
            <strong>{links.length}</strong>
          </div>
          <div className="stat">
            <span>Confirmed conversions</span>
            <strong>Unavailable</strong>
          </div>
        </div>
        <Panel title="Tracking links">
          <Table
            headers={[
              "Name",
              "Source",
              "Destination",
              "Clicks",
              "Actions",
            ]}
            rows={links.filter(matches).map((l) => [
              l.name,
              l.source,
              <a
                className="linkwrap"
                href={l.destination}
                target="_blank"
                rel="noreferrer"
              >
                {l.destination}
              </a>,
              fmt(l.clicks),
              <div className="row-actions"><Btn
                kind="secondary small"
                onClick={() =>
                  action(async () => {
                    await navigator.clipboard.writeText(
                      l.destination,
                    );
                    N("Link copied.");
                  })
                }
              >
                Copy UTM link
              </Btn><Btn kind="secondary small" onClick={() => M({title:"Record clicks",defaults:{clicks:l.clicks??""},fields:[{label:"Total clicks",name:"clicks",type:"number",required:true}],submit:v=>change("/links/"+l.id+"/clicks",v)})}>Record clicks</Btn><Btn kind="secondary small" onClick={()=>remove("/links/"+l.id,l.name)}>Remove</Btn></div>,
            ])}
          />
        </Panel>
      </>
    );
  } else if (route === "media" || route === "competitors") {
    const kind = route === "media" ? "asset" : "competitor";
    page = (
      <>
        {heading(
          labels[route],
          route === "media"
            ? "Save images on this device or add public media URLs."
            : "Maintain a manual public research watchlist.",
          <Btn
            onClick={() =>
              createRecord(
                kind,
                route === "media" ? "Add media URL" : "Add competitor",
                route === "media"
                  ? "Public HTTPS media URL"
                  : "Public profile URL and research notes",
              )
            }
          >
            + Add {kind}
          </Btn>,
        )}
        {route==="media" && <Panel title="Upload local image"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)action(async()=>{const value=await imageFile(file);await change("/records",{workspaceId:workspace,kind:"asset",name:file.name.slice(0,200),value});});}}/><p className="muted">Up to 3 MB per image; included in JSON backups.</p></Panel>}
        <Panel>
          <Table
            headers={["Name", "URL / notes", "Created", "Actions"]}
            rows={records
              .filter((r) => r.kind === kind)
              .filter(matches)
              .map((r) => [
                r.name,
                r.kind==="asset" && r.value.startsWith("data:image/") ? <img className="asset-thumb" src={r.value} alt={r.name}/> : <span className="linkwrap">{r.value}</span>,
                date(r.createdAt),
                <Btn
                  kind="secondary small"
                  onClick={() => remove("/records/" + r.id, r.name)}
                >
                  Remove
                </Btn>,
              ])}
          />
        </Panel>
      </>
    );
  } else if (route === "recommendations") {
    page = (
      <>
        {heading(
          "Recommendations",
          "Operational recommendations based on recorded workspace data.",
        )}
        <div className="workspace-grid">
          {[
            !accounts.length && [
              "Add an account",
              "Add a social profile to begin recording performance.",
            ],
            !posts.length && [
              "Create your first content",
              "Build a repeatable publishing schedule.",
            ],
            !links.length && [
              "Add a tracking link",
              "Attribute campaign activity to your next campaign.",
            ],
            posts.some((p) => p.status === "Failed") && [
              "Review failed jobs",
              "Verify the original publication status before attempting another post.",
            ],
          ]
            .filter(Boolean)
            .map(([t, d]) => (
              <Panel key={t} title={t}>
                <p>{d}</p>
              </Panel>
            ))}
        </div>
        <Panel>
          <p>
            These are rule-based suggestions. AI generation and prediction are
            not connected in this release.
          </p>
        </Panel>
      </>
    );
  } else if (route === "reports") {
    page = (
      <>
        {heading(
          "Reports",
          "Export current workspace content and actual publishing data.",
          <Btn onClick={() => downloadCSV(posts, accountName)}>Export CSV</Btn>,
        )}
        {statCards}
        <Panel title="Publication report">
          <Table
            headers={[
              "Content",
              "Platform",
              "Account",
              "Date",
              "Status",
              "Actions",
            ]}
            rows={dataRows(posts)}
          />
        </Panel>
      </>
    );
  } else if (route === "settings") {
    page = (
      <>
        {heading(
          "Workspace settings",
          "Manage workspace details and brand voice.",
          <Btn disabled={!ws} onClick={() => createWorkspace(ws)}>Edit workspace</Btn>,
        )}
        <Panel title="General settings">
          <dl>
            <dt>Name</dt>
            <dd>{ws?.name}</dd>
            <dt>Industry</dt>
            <dd>{ws?.industry || "—"}</dd>
            <dt>Timezone</dt>
            <dd>{ws?.timezone}</dd>
            <dt>Brand voice</dt>
            <dd>{ws?.brandVoice || "—"}</dd>
          </dl>
        </Panel>
        <Panel title="Local storage & backups">
          <p>
            All workspace data is stored in IndexedDB on this browser. Export a backup before deleting browser data or switching devices. Backups are not encrypted.
          </p>
          {backupControls}
        </Panel>
      </>
    );
  } else if (route === "inbox")
    page = blocked(
      "Social inbox",
      "Manage comments and messages when authorized integrations are available.",
    );
  else if (route === "team")
    page = blocked(
      "Team & permissions",
      "This edition is stored on a single browser without user accounts.",
    );
  else if (route === "billing")
    page = blocked(
      "Billing",
      "Subscription and payment processing are not enabled.",
    );
  else
    page = blocked(
      "Page not found",
      "Choose an available section from navigation.",
    );
  return (
    <>
      {loading ? (
        <div className="loading">Loading Growbite…</div>
      ) : (
        <div className={"shell " + (collapsed ? "collapsed" : "")}>
          <aside className={mobile ? "open" : ""}>
            <div className="brand">
              <span className="mark">↗</span>
              <b>Growbite</b>
              <button
                className="icon-btn collapse"
                onClick={() => C(!collapsed)}
                aria-label="Collapse sidebar"
              >
                <Icon name="menu" />
              </button>
            </div>
            <div className="workspace-switch">
              <div className="avatar">
                {ws?.name.slice(0, 2).toUpperCase() || "WS"}
              </div>
              <select
                aria-label="Switch workspace"
                value={workspace}
                onChange={(e) => {
                  W(e.target.value);
                  ED(null);
                  navigate("overview");
                }}
              >
                {!ws && <option value="">No workspace</option>}
                {state.workspaces.map((w) => (
                  <option value={w.id} key={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <nav>
              {groups.map(([g, items]) => (
                <div className="navgroup" key={g}>
                  <small>{g}</small>
                  {items.map(([id, title, icon]) => (
                    <a
                      key={id}
                      href={"#" + id}
                      title={title}
                      aria-current={route === id ? "page" : undefined}
                      className={route === id ? "active" : ""}
                      onClick={() => {
                        if (id === "composer") ED(null);
                        navigate(id);
                      }}
                    >
                      <Icon name={icon} />
                      <span>{title}</span>
                    </a>
                  ))}
                </div>
              ))}
            </nav>
            <div className="sidebar-footer">
              <button className="plain" onClick={() => DK(!dark)}>
                {dark ? "Light mode" : "Dark mode"}
              </button>
              <button className="plain" onClick={() => action(exportBackup)}>Export JSON</button>
              <button className="plain" onClick={() => document.getElementById("backup-file").click()}>Import JSON</button>
              <div className="profile"><div className="avatar">GB</div><span>Local workspace</span></div>
            </div>
          </aside>
          <main>
            <header>
              <button
                className="icon-btn mobile-menu"
                onClick={() => MB(!mobile)}
                aria-label="Toggle menu"
              >
                <Icon name="menu" />
              </button>
              <div className="breadcrumb">
                {ws?.name || "Workspace"} <span> / </span>{" "}
                {labels[route] || "Overview"}
              </div>
              <label className="global-search">
                <Icon name="search" />
                <input
                  placeholder="Search current view…"
                  value={search}
                  onChange={(e) => Q(e.target.value)}
                />
              </label>
              <Btn onClick={ws ? newContent : () => createWorkspace()}>
                + <span>Create content</span>
              </Btn>
              <button
                className="icon-btn"
                aria-label="Refresh"
                onClick={() => action(refresh)}
              >
                <Icon name="activity" />
              </button>
            </header>
            <div className="content">{page}</div>
          </main>
        </div>
      )}
      <input id="backup-file" type="file" accept=".json,application/json" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value="";restore(file);}}/>
      {modal && (
        <FormModal
          title={modal.title}
          fields={modal.fields}
          defaults={modal.defaults}
          onSubmit={modal.submit}
          onClose={() => M(null)}
        />
      )}{" "}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => N("")} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
      {offline && (
        <Modal
          title="Local storage unavailable"
          blocking
          actions={
            <><Btn kind="secondary" onClick={()=>document.getElementById("backup-file").click()}>Restore backup</Btn><Btn onClick={connect} disabled={retrying}>
              {retrying ? "Loading…" : "Retry storage"}
            </Btn></>
          }
        >
          <div className="offline-symbol">
            <Icon name="warning" size={32} />
          </div>
          <p>
            Growbite cannot access local browser storage. Check browser permissions or available storage.
          </p>
          <p className="muted">
            No sample data will replace existing records. You can restore a valid backup if needed.
          </p>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
