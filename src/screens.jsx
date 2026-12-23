import React, { useState } from "react";
import { Offline, imageFile } from "./api.js";
import { fmt } from "./format.js";
import { Btn, Field, Panel, Empty, Table } from "./components.jsx";
function Composer({
  accounts,
  campaigns,
  ws,
  edit,
  submit,
  connect,
  onOffline,
}) {
  const [title, T] = useState(edit?.title || ""),
    [selected, S] = useState(edit ? [edit.accountId] : []),
    [variants, V] = useState(
      edit
        ? {
            [edit.accountId]: {
              caption: edit.caption,
              mediaUrl: edit.mediaUrl,
            },
          }
        : {},
    ),
    [campaign, C] = useState(edit?.campaignId || ""),
    [when, W] = useState(edit?.scheduledAt ? new Date(Date.parse(edit.scheduledAt)-new Date(edit.scheduledAt).getTimezoneOffset()*60000).toISOString().slice(0,16) : ""),
    [active, A] = useState(edit?.accountId || ""),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  function toggle(id) {
    S((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    A(id);
    V((v) => ({ ...v, [id]: v[id] || { caption: "", mediaUrl: "" } }));
  }
  function field(id, key, value) {
    V((v) => ({ ...v, [id]: { ...v[id], [key]: value } }));
  }
  async function save(action) {
    B(true);
    E("");
    try {
      if (!title.trim() || !selected.length)
        throw Error("Title and at least one account are required.");
      if (action === "Schedule" && !when)
        throw Error("Select a publication date and time.");
      
      await submit({
        id: edit?.id || "",
        workspaceId: ws,
        title,
        campaignId: campaign,
        action,
        scheduledAt: when ? new Date(when).toISOString() : "",
        variants: selected.map((id) => ({ accountId: id, ...variants[id] })),
      });
    } catch (e) {
      if (e instanceof Offline) onOffline();
      else E(e.message);
    } finally {
      B(false);
    }
  }
  const a =
    accounts.find((a) => a.id === active && selected.includes(a.id)) ||
    accounts.find((a) => selected.includes(a.id));
  return (
    <div className="two-col equal">
      <Panel title="Create content">
        <Field
          label="Internal title"
          value={title}
          onChange={(e) => T(e.target.value)}
          required
        />
        <div className="field">
          <span>Select social accounts</span>
          {accounts.map((a) => (
            <label className="check" key={a.id}>
              <input
                type="checkbox"
                checked={selected.includes(a.id)}
                onChange={() => toggle(a.id)}
              />
              {a.platform} · {a.name}
            </label>
          ))}
          {!accounts.length && (
            <Empty
              text="Add an account to create content."
              action={<Btn onClick={connect}>Add account</Btn>}
            />
          )}
        </div>
        <Field
          label="Campaign"
          value={campaign}
          onChange={(e) => C(e.target.value)}
          options={[
            { value: "", label: "None" },
            ...campaigns.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        {selected.map((id) => {
          const a = accounts.find((a) => a.id === id);
          return (
            <div className="variant" key={id}>
              <h3>
                {a?.platform} · {a?.name}
              </h3>
              <Field
                label="Caption"
                value={variants[id]?.caption}
                type="textarea"
                onChange={(e) => field(id, "caption", e.target.value)}
              />
              <Field label="Public HTTPS media URL (optional)" value={variants[id]?.mediaUrl?.startsWith("data:") ? "" : variants[id]?.mediaUrl || ""} type="url" onChange={e=>field(id,"mediaUrl",e.target.value)}/>
              <label className="field"><span>Or upload local image (max 3 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(file)try{field(id,"mediaUrl",await imageFile(file));E("");}catch(err){E(err.message);}}}/></label>
              {variants[id]?.mediaUrl && <Btn kind="secondary small" onClick={()=>field(id,"mediaUrl","")}>Remove media</Btn>}
              <small>
                {variants[id]?.caption?.length || 0} characters ·{" "}
                {variants[id]?.mediaUrl ? "Media attached" : "Text post"}
              </small>
            </div>
          );
        })}
        <p className="muted">Scheduling is a local reminder. Publish on the platform and then mark the post as published in the library.</p>
        <Field
          label="Schedule time (browser local timezone)"
          type="datetime-local"
          value={when}
          onChange={(e) => W(e.target.value)}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <Btn kind="secondary" disabled={busy} onClick={() => save("Draft")}>
            Save draft
          </Btn>
          <Btn
            kind="secondary"
            disabled={busy}
            onClick={() => save("Schedule")}
          >
            Schedule
          </Btn>
          <Btn disabled={busy} onClick={() => save("Publish")}>
            Prepare to publish
          </Btn>
        </div>
      </Panel>
      <Panel title="Platform preview">
        <div className="tabs">
          {selected.map((id) => (
            <button
              key={id}
              className={a?.id === id ? "active" : ""}
              onClick={() => A(id)}
            >
              {accounts.find((a) => a.id === id)?.platform}
            </button>
          ))}
        </div>
        {a ? (
          <div className="preview">
            <div className="profile">
              <div className="avatar">{a.name.slice(0, 2).toUpperCase()}</div>
              <div>
                <b>{a.name}</b>
                <small>{a.platform} · Preview</small>
              </div>
            </div>
            <p className="caption-preview">
              {variants[a.id]?.caption || "Your caption will appear here."}
            </p>
            {variants[a.id]?.mediaUrl &&
              /^(https:\/\/|data:image\/)/.test(variants[a.id].mediaUrl) && (
                <img src={variants[a.id].mediaUrl} alt="Content preview" />
              )}
          </div>
        ) : (
          <Empty text="Select an account to preview your post." />
        )}
      </Panel>
    </div>
  );
}
function Growth({ metrics, accounts }) {
  if (!metrics.length)
    return (
      <Empty text="No follower history yet. Record a follower snapshot on the Social Accounts page." />
    );
  const data = metrics.slice().sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <div className="bar-chart">
        {data.slice(-14).map((m, i) => (
          <div key={i} className="bar-col" title={m.date + " · " + m.followers}>
            <div
              className="bar"
              style={{
                height:
                  Math.max(
                    4,
                    (100 * m.followers) /
                      Math.max(1, ...data.map((x) => x.followers)),
                  ) + "%",
              }}
            />
            <small>{m.date.slice(5)}</small>
          </div>
        ))}
      </div>
      <Table
        headers={["Date", "Account", "Followers"]}
        rows={data
          .slice(-10)
          .reverse()
          .map((m) => [
            m.date,
            accounts.find((a) => a.id === m.accountId)?.name,
            fmt(m.followers),
          ])}
      />
    </>
  );
}
function Calendar({ posts }) {
  const [month, M] = useState(new Date());
  const y = month.getFullYear(),
    m = month.getMonth(),
    first = new Date(y, m, 1).getDay(),
    days = new Date(y, m + 1, 0).getDate();
  return (
    <Panel
      title={month.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })}
      action={
        <div className="row-actions">
          <Btn kind="secondary small" onClick={() => M(new Date(y, m - 1, 1))}>
            Previous
          </Btn>
          <Btn kind="secondary small" onClick={() => M(new Date(y, m + 1, 1))}>
            Next
          </Btn>
        </div>
      }
    >
      <div className="calendar">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="day-head">
            {d}
          </div>
        ))}
        {Array.from({ length: first + days }, (_, i) => {
          const day = i - first + 1;
          return (
            <div className="day" key={i}>
              {day > 0 && (
                <>
                  <b>{day}</b>
                  {posts
                    .filter((p) => {
                      const d = new Date(p.scheduledAt || p.publishedAt);
                      return (
                        d.getFullYear() === y &&
                        d.getMonth() === m &&
                        d.getDate() === day
                      );
                    })
                    .map((p) => (
                      <div key={p.id} className="event">
                        {p.title}
                        <small>{p.status}</small>
                      </div>
                    ))}
                </>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
function downloadCSV(posts, accountName) {
  const quote = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^[\s]*[=+@\-]|^[\t\r\n]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const rows = [
    ["Title", "Account", "Status", "Scheduled", "Published", "Published URL"],
    ...posts.map((p) => [
      p.title,
      accountName(p.accountId),
      p.status,
      p.scheduledAt,
      p.publishedAt,
      p.remoteId,
    ]),
  ];
  const u = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(quote).join(",")).join("\n")], {
      type: "text/csv",
    }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = "growbite-report.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

export { Composer, Growth, Calendar, downloadCSV };
