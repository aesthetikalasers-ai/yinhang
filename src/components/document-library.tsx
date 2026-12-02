"use client";

import { useMemo, useRef, useState } from "react";
import { Download, Upload, FileText, Search, SearchX, Folder } from "lucide-react";
import { downloadCsv } from "@/lib/csv";

export type DocumentRecord = {
  id: string;
  name: string;
  category: string;
  addedOn: string;
  fileType: string;
  size: string;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function DocumentLibrary({
  documents,
  businessDate
}: {
  documents: DocumentRecord[];
  businessDate: string;
}) {
  const [items, setItems] = useState<DocumentRecord[]>(documents);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All documents");
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(
    () => ["All documents", ...Array.from(new Set(items.map((doc) => doc.category)))],
    [items]
  );

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((doc) => {
      if (category !== "All documents" && doc.category !== category) return false;
      if (!needle) return true;
      return [doc.name, doc.category, doc.fileType, doc.addedOn]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [items, query, category]);

  const isFiltered = category !== "All documents" || query.trim().length > 0;

  const reset = () => {
    setQuery("");
    setCategory("All documents");
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added = Array.from(files).map((file, index) => ({
      id: `upload-${file.name}-${index}`,
      name: file.name,
      category: "Uploaded",
      addedOn: businessDate,
      fileType: (file.name.split(".").pop() ?? "FILE").toUpperCase(),
      size: formatBytes(file.size)
    }));
    setItems((current) => [...added, ...current]);
    setCategory("All documents");
    setNotice(`${added.length} document${added.length === 1 ? "" : "s"} added to the archive.`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const exportList = () => {
    downloadCsv(
      "document-library.csv",
      ["Document", "Category", "Added", "Type", "Size"],
      rows.map((doc) => [doc.name, doc.category, doc.addedOn, doc.fileType, doc.size])
    );
  };

  const downloadRecord = (doc: DocumentRecord) => {
    downloadCsv(
      `${slugify(doc.name)}.csv`,
      ["Field", "Value"],
      [
        ["Document", doc.name],
        ["Category", doc.category],
        ["Added", doc.addedOn],
        ["Type", doc.fileType],
        ["Size", doc.size],
        ["Archive", "Encrypted document archive"],
        ["Reference", doc.id]
      ]
    );
  };

  return (
    <section className="panel table-panel">
      <div className="panel-head module-table-head">
        <div>
          <h2 className="panel-title">Document library</h2>
          <p className="section-caption">
            {rows.length === 0 ? "No documents" : `${rows.length} of ${items.length} files`} · encrypted at rest
          </p>
        </div>
        <div className="module-toolbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="visually-hidden-input"
            onChange={(event) => handleFiles(event.target.files)}
            aria-label="Select documents to upload"
          />
          <button className="primary-action" type="button" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} aria-hidden="true" /> Upload document
          </button>
        </div>
      </div>
      <div className="module-toolbar">
        <label className="module-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search documents"
            placeholder="Search documents"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="module-toolbar-actions">
          <button className="module-filter" type="button" onClick={exportList} disabled={rows.length === 0}>
            <Download size={14} aria-hidden="true" /> Export list
          </button>
        </div>
      </div>
      <div className="filter-chip-row">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={item === category ? "filter-chip active" : "filter-chip"}
            aria-pressed={item === category}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {notice && <p className="inline-notice" role="status">{notice}</p>}
      {rows.length === 0 ? (
        isFiltered ? (
          <div className="module-empty">
            <span className="empty-icon"><SearchX size={18} aria-hidden="true" /></span>
            <p className="empty-title">No documents match your search</p>
            <p className="empty-copy">Try another name, category or file type.</p>
            <button className="row-action" type="button" onClick={reset}>Clear filters</button>
          </div>
        ) : (
          <div className="module-empty">
            <span className="empty-icon"><Folder size={18} aria-hidden="true" /></span>
            <p className="empty-title">No documents on file</p>
            <p className="empty-copy">
              Upload identity, legal or tax documents to keep them in the encrypted archive.
            </p>
          </div>
        )
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Category</th>
                <th>Added</th>
                <th>Type</th>
                <th className="num">Size</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((doc) => (
                <tr key={doc.id} className="data-row">
                  <td>
                    <span className="cell-primary">
                      <FileText size={13} className="cell-icon" aria-hidden="true" />
                      {doc.name}
                    </span>
                  </td>
                  <td>{doc.category}</td>
                  <td>{doc.addedOn}</td>
                  <td>{doc.fileType}</td>
                  <td className="num">{doc.size}</td>
                  <td>
                    <button className="row-action" type="button" onClick={() => downloadRecord(doc)}>
                      <Download size={13} aria-hidden="true" /> Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
