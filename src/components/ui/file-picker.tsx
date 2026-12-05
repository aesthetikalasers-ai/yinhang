"use client";

import { useRef, useState, type DragEvent } from "react";
import { FileText, RefreshCw, UploadCloud, X } from "lucide-react";

/**
 * Localised file picker.
 *
 * The native `<input type="file">` renders its own button and "no file chosen"
 * label in the *browser* language, not the portal language: a client reading the
 * portal in Chinese on an English browser saw "Choose File", and an English
 * portal on a Chinese browser showed "选取文件 / 未选择文件". The input is
 * therefore visually hidden and every visible string comes from the copy object
 * the page already resolved for the current locale.
 *
 * The hidden input carries no `required` attribute: the browser would validate
 * it with a native, browser-language tooltip. Callers validate in JS and render
 * their own translated message instead.
 */
export type FilePickerCopy = {
  choose: string;
  change: string;
  empty: string;
  drop: string;
  remove: string;
  formats: string;
  selected: string;
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilePicker({
  copy,
  file,
  onSelect,
  accept,
  disabled = false,
  inputId
}: {
  copy: FilePickerCopy;
  file: File | null;
  onSelect: (file: File | null) => void;
  accept: string;
  disabled?: boolean;
  inputId?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const take = (files: FileList | null) => {
    const next = files?.[0] ?? null;
    if (next) onSelect(next);
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    setDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    // Ignore the flicker caused by moving over a child element.
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer.files);
  };

  return (
    <div
      className={`file-picker${dragging ? " is-dragging" : ""}${disabled ? " is-disabled" : ""}`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <input
        id={inputId}
        ref={inputRef}
        className="file-picker-input"
        type="file"
        accept={accept}
        disabled={disabled}
        tabIndex={-1}
        onChange={(event) => {
          take(event.target.files);
          // Reset so choosing the same file twice still fires a change event.
          event.target.value = "";
        }}
      />

      {file ? (
        <div className="file-picker-selected">
          <span className="file-picker-icon" aria-hidden="true"><FileText size={18} /></span>
          <span className="file-picker-meta">
            <strong title={file.name}>{file.name}</strong>
            <small>{formatBytes(file.size)} · {copy.selected}</small>
          </span>
          <span className="file-picker-actions">
            <button
              type="button"
              className="file-picker-link"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
            >
              <RefreshCw size={12} aria-hidden="true" />{copy.change}
            </button>
            <button
              type="button"
              className="file-picker-remove"
              onClick={() => onSelect(null)}
              aria-label={copy.remove}
              title={copy.remove}
              disabled={disabled}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </span>
        </div>
      ) : (
        <button
          type="button"
          className="file-picker-drop"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          <span className="file-picker-icon" aria-hidden="true"><UploadCloud size={20} /></span>
          <span className="file-picker-copy">
            <strong>{copy.choose}</strong>
            <small>{copy.empty} · {copy.drop}</small>
          </span>
          <span className="file-picker-formats">{copy.formats}</span>
        </button>
      )}
    </div>
  );
}
