import React, { useEffect, useState, useRef } from "react";
import { Offline } from "./api.js";
const icons = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  link: "M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2",
  file: "M5 3h10l4 4v14H5z M15 3v5h4 M8 12h8 M8 16h8",
  edit: "M5 19l4-1L21 6l-4-4L5 14z M14 5l4 4",
  calendar: "M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18",
  image: "M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M16 7h.01",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2",
  trend: "M3 17l6-6 4 4 8-9 M15 6h6v6",
  users:
    "M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M18 8a3 3 0 0 1 0 6 M22 21v-3",
  search: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M15 15l6 6",
  spark: "M3 20L20 3 M6 3v6 M3 6h6 M20 15v6 M17 18h6",
  flag: "M5 21V3h15l-4 5 4 5H5",
  activity: "M2 12h5l3-8 4 16 3-8h5",
  message: "M3 3h18v14H8l-5 4z",
  layers: "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
  settings: "M4 4h16v16H4z M8 8h8v8H8z",
  card: "M2 5h20v14H2z M2 10h20",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M9 21h6",
  warning: "M12 3L2 21h20z M12 9v5 M12 17h.01",
};
function Icon({ name, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name] || icons.file} />
    </svg>
  );
}
function Btn({
  children,
  onClick,
  kind = "",
  type = "button",
  disabled = false,
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={"btn " + kind}
    >
      {children}
    </button>
  );
}
function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  options,
  required = false,
  placeholder = "",
  children,
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {options ? (
        <select
          name={name}
          value={value}
          onChange={onChange}
          required={required}
        >
          {options.map((o) => (
            <option
              key={typeof o === "string" ? o : o.value}
              value={typeof o === "string" ? o : o.value}
            >
              {typeof o === "string" ? o : o.label}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          rows={5}
        />
      ) : (
        <input
          name={name}
          value={value}
          onChange={onChange}
          type={type}
          required={required}
          placeholder={placeholder}
          autoComplete={type === "password" ? "off" : undefined}
        />
      )}{" "}
      {children}
    </label>
  );
}
function Panel({ title, action, children }) {
  return (
    <section className="panel">
      {title && (
        <div className="panel-head">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
function Empty({ text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name="file" size={24} />
      </div>
      <p>{text}</p>
      {action}
    </div>
  );
}
function Badge({ value }) {
  return (
    <span
      className={
        "badge " +
        (["Connected", "Published", "Active"].includes(value)
          ? "good"
          : ["Failed", "Cancelled"].includes(value)
            ? "bad"
            : ["Scheduled", "Publishing"].includes(value)
              ? "blue"
              : "")
      }
    >
      {value || "—"}
    </span>
  );
}
function Table({ headers, rows, empty = "No records yet." }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty text={empty} />}
    </div>
  );
}
function Modal({ title, children, actions, onClose, blocking = false }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !blocking) onClose?.();
      }}
    >
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !blocking) onClose?.();
          if (e.key === "Tab") {
            let els = [
              ...ref.current.querySelectorAll(
                "button:not(:disabled),input:not(:disabled),select,textarea,a[href]",
              ),
            ];
            if (els.length) {
              if (e.shiftKey && document.activeElement === els[0]) {
                e.preventDefault();
                els.at(-1).focus();
              } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
                e.preventDefault();
                els[0].focus();
              }
            }
          }
        }}
      >
        <div className="panel-head">
          <h2>{title}</h2>
          {!blocking && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </div>
        {children}
        <div className="actions">{actions}</div>
      </section>
    </div>
  );
}
function FormModal({ title, fields, onClose, onSubmit, defaults = {} }) {
  const [values, set] = useState(defaults),
    [busy, B] = useState(false),
    [error, E] = useState("");
  return (
    <Modal title={title} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          B(true);
          E("");
          try {
            await onSubmit(values);
            onClose();
          } catch (err) {
            if (!(err instanceof Offline)) E(err.message);
          } finally {
            B(false);
          }
        }}
      >
        {fields.map((f) => (
          <Field
            key={f.name}
            {...f}
            value={values[f.name] ?? ""}
            onChange={(e) => set((v) => ({ ...v, [f.name]: e.target.value }))}
          />
        ))}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="actions">
          <Btn kind="secondary" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

export { Icon, Btn, Field, Panel, Empty, Badge, Table, Modal, FormModal };
