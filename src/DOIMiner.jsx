import { useState, useCallback, useMemo, useRef } from "react";

const ACCENT = "#E8FF47";
const BG = "#0C0F14";
const SURFACE = "#161A22";
const SURFACE2 = "#1E2330";
const BORDER = "#2A3040";
const TEXT = "#E2E6ED";
const TEXT_DIM = "#7A8399";
const DANGER = "#FF6B6B";

const fonts = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@300;400;500;600;700&display=swap');
`;

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseCSVLine(lines[0]);
  const rows = lines.slice(1).map((line, i) => {
    const vals = parseCSVLine(line);
    const obj = { _id: i };
    headers.forEach((h, idx) => (obj[h] = vals[idx] || ""));
    return obj;
  });
  return { headers, rows };
}

function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

function toCSV(headers, rows) {
  const escape = (v) => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const lines = [headers.map(escape).join(",")];
  rows.forEach((r) => lines.push(headers.map((h) => escape(r[h])).join(",")));
  return lines.join("\n");
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const DropZone = ({ onFile, dragging, setDragging }) => {
  const inputRef = useRef(null);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) onFile(file);
    },
    [onFile, setDragging]
  );

  const handleDragOver = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(true);
    },
    [setDragging]
  );

  const handleDragLeave = useCallback(() => setDragging(false), [setDragging]);

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={() => inputRef.current?.click()}
      style={{
        border: `2px dashed ${dragging ? ACCENT : BORDER}`,
        borderRadius: 16,
        padding: "64px 32px",
        textAlign: "center",
        cursor: "pointer",
        background: dragging
          ? `${ACCENT}08`
          : `linear-gradient(135deg, ${SURFACE} 0%, ${SURFACE2} 100%)`,
        transition: "all 0.3s ease",
        transform: dragging ? "scale(1.01)" : "scale(1)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 50%, ${ACCENT}06 0%, transparent 70%)`,
          opacity: dragging ? 1 : 0,
          transition: "opacity 0.3s ease",
        }}
      />
      <div style={{ position: "relative", zIndex: 1 }}>
        <div style={{ fontSize: 48, marginBottom: 16, opacity: dragging ? 1 : 0.6, transition: "opacity 0.3s" }}>
          {dragging ? "⬇" : "📄"}
        </div>
        <p
          style={{
            fontFamily: "'Outfit', sans-serif",
            fontSize: 18,
            fontWeight: 600,
            color: dragging ? ACCENT : TEXT,
            margin: "0 0 8px",
            transition: "color 0.3s",
          }}
        >
          {dragging ? "Release to upload" : "Drop your CSV file here"}
        </p>
        <p
          style={{
            fontFamily: "'Outfit', sans-serif",
            fontSize: 14,
            color: TEXT_DIM,
            margin: 0,
          }}
        >
          or click to browse · supports .csv and .txt files
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.txt"
        style={{ display: "none" }}
        onChange={(e) => {
          if (e.target.files[0]) onFile(e.target.files[0]);
        }}
      />
    </div>
  );
};

const Badge = ({ children, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      padding: "6px 14px",
      borderRadius: 8,
      border: `1px solid ${active ? ACCENT : BORDER}`,
      background: active ? `${ACCENT}18` : "transparent",
      color: active ? ACCENT : TEXT_DIM,
      cursor: "pointer",
      transition: "all 0.2s ease",
    }}
  >
    {children}
  </button>
);

const SortArrow = ({ direction }) => (
  <span
    style={{
      display: "inline-block",
      marginLeft: 6,
      fontSize: 10,
      color: ACCENT,
      transition: "transform 0.2s",
      transform: direction === "desc" ? "rotate(180deg)" : "rotate(0deg)",
    }}
  >
    ▲
  </span>
);

export default function DOIMiner() {
  const [data, setData] = useState(null);
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const [search, setSearch] = useState("");
  const [expandedRow, setExpandedRow] = useState(null);
  const [animateIn, setAnimateIn] = useState(false);

  const handleFile = useCallback((file) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const parsed = parseCSV(e.target.result);
      setData(parsed);
      setTimeout(() => setAnimateIn(true), 50);
    };
    reader.readAsText(file);
  }, []);

  const handleSort = useCallback(
    (col) => {
      if (sortCol === col) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortCol(col);
        setSortDir("asc");
      }
    },
    [sortCol]
  );

  const filtered = useMemo(() => {
    if (!data) return [];
    let rows = [...data.rows];
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((r) =>
        data.headers.some((h) => String(r[h]).toLowerCase().includes(q))
      );
    }
    if (sortCol) {
      rows.sort((a, b) => {
        const va = String(a[sortCol] ?? "").toLowerCase();
        const vb = String(b[sortCol] ?? "").toLowerCase();
        const na = parseFloat(va);
        const nb = parseFloat(vb);
        if (!isNaN(na) && !isNaN(nb)) return sortDir === "asc" ? na - nb : nb - na;
        return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      });
    }
    return rows;
  }, [data, search, sortCol, sortDir]);

  const stats = useMemo(() => {
    if (!data) return null;
    const years = data.rows
      .map((r) => {
        const yh = data.headers.find((h) => h.toLowerCase().includes("year") || h.toLowerCase().includes("date"));
        if (!yh) return null;
        const m = String(r[yh]).match(/(\d{4})/);
        return m ? parseInt(m[1]) : null;
      })
      .filter(Boolean);
    const uniqueYears = [...new Set(years)].sort();
    const withAbstract = data.rows.filter((r) => {
      const ah = data.headers.find((h) => h.toLowerCase().includes("abstract"));
      return ah && r[ah] && r[ah].trim().length > 0;
    }).length;
    return {
      total: data.rows.length,
      withAbstract,
      yearRange: uniqueYears.length > 0 ? `${uniqueYears[0]}–${uniqueYears[uniqueYears.length - 1]}` : "N/A",
      columns: data.headers.length,
    };
  }, [data]);

  const handleExport = () => {
    if (!data) return;
    const csv = toCSV(data.headers, filtered);
    downloadBlob(csv, `sorted_${fileName || "export.csv"}`, "text/csv");
  };

  const handleReset = () => {
    setData(null);
    setFileName("");
    setSortCol(null);
    setSortDir("asc");
    setSearch("");
    setExpandedRow(null);
    setAnimateIn(false);
  };

  const truncate = (s, len = 80) => {
    if (!s || s.length <= len) return s;
    return s.slice(0, len) + "…";
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: BG,
        color: TEXT,
        fontFamily: "'Outfit', sans-serif",
        padding: 0,
        margin: 0,
      }}
    >
      <style>{fonts}</style>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: ${BG}; }
        ::-webkit-scrollbar-thumb { background: ${BORDER}; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: ${TEXT_DIM}; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideDown {
          from { opacity: 0; max-height: 0; }
          to { opacity: 1; max-height: 400px; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
        .table-row:hover { background: ${SURFACE2} !important; }
        .header-cell:hover { color: ${ACCENT} !important; }
      `}</style>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        {/* Header */}
        <div style={{ marginBottom: 48, animation: "fadeUp 0.6s ease-out" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: ACCENT,
                boxShadow: `0 0 12px ${ACCENT}60`,
                animation: "pulse 2s infinite",
              }}
            />
            <span
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                color: ACCENT,
              }}
            >
              DOI Miner
            </span>
          </div>
          <h1
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: 36,
              fontWeight: 700,
              color: TEXT,
              lineHeight: 1.2,
              marginBottom: 8,
            }}
          >
            Scientific Text Extraction
            <br />
            <span style={{ color: TEXT_DIM, fontWeight: 300 }}>& Analysis Dashboard</span>
          </h1>
          <p
            style={{
              fontSize: 15,
              color: TEXT_DIM,
              maxWidth: 520,
              lineHeight: 1.6,
            }}
          >
            Upload your article CSV to sort, search, and clean your research data.
            Export the organized results when you're done.
          </p>
        </div>

        {/* Drop zone or data view */}
        {!data ? (
          <div style={{ animation: "fadeUp 0.6s ease-out 0.1s both" }}>
            <DropZone onFile={handleFile} dragging={dragging} setDragging={setDragging} />
            <div
              style={{
                marginTop: 32,
                padding: "20px 24px",
                background: SURFACE,
                borderRadius: 12,
                border: `1px solid ${BORDER}`,
              }}
            >
              <p
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 12,
                  color: TEXT_DIM,
                  lineHeight: 1.8,
                }}
              >
                <span style={{ color: ACCENT }}>Expected format →</span> CSV with columns like{" "}
                <span style={{ color: TEXT }}>doi</span>,{" "}
                <span style={{ color: TEXT }}>title</span>,{" "}
                <span style={{ color: TEXT }}>authors</span>,{" "}
                <span style={{ color: TEXT }}>year</span>,{" "}
                <span style={{ color: TEXT }}>abstract</span>
              </p>
            </div>
          </div>
        ) : (
          <div style={{ animation: animateIn ? "fadeUp 0.5s ease-out" : "none" }}>
            {/* Stats bar */}
            {stats && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: 12,
                  marginBottom: 24,
                }}
              >
                {[
                  { label: "Articles", value: stats.total, icon: "📑" },
                  { label: "With Abstract", value: stats.withAbstract, icon: "📝" },
                  { label: "Year Range", value: stats.yearRange, icon: "📅" },
                  { label: "Columns", value: stats.columns, icon: "📊" },
                ].map((s, i) => (
                  <div
                    key={i}
                    style={{
                      background: SURFACE,
                      border: `1px solid ${BORDER}`,
                      borderRadius: 12,
                      padding: "16px 20px",
                      animation: `fadeUp 0.4s ease-out ${0.1 * i}s both`,
                    }}
                  >
                    <div style={{ fontSize: 20, marginBottom: 4 }}>{s.icon}</div>
                    <div
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 22,
                        fontWeight: 700,
                        color: TEXT,
                      }}
                    >
                      {s.value}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: TEXT_DIM,
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}
                    >
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Toolbar */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 12,
                marginBottom: 20,
                animation: "fadeUp 0.4s ease-out 0.3s both",
              }}
            >
              <div style={{ position: "relative", flex: "1 1 240px", minWidth: 200 }}>
                <span
                  style={{
                    position: "absolute",
                    left: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: 14,
                    color: TEXT_DIM,
                    pointerEvents: "none",
                  }}
                >
                  ⌕
                </span>
                <input
                  type="text"
                  placeholder="Search across all fields..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px 10px 36px",
                    borderRadius: 10,
                    border: `1px solid ${BORDER}`,
                    background: SURFACE,
                    color: TEXT,
                    fontSize: 14,
                    fontFamily: "'Outfit', sans-serif",
                    outline: "none",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = ACCENT)}
                  onBlur={(e) => (e.target.style.borderColor = BORDER)}
                />
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {data.headers.slice(0, 6).map((h) => (
                  <Badge key={h} active={sortCol === h} onClick={() => handleSort(h)}>
                    {h} {sortCol === h && <SortArrow direction={sortDir} />}
                  </Badge>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
                <button
                  onClick={handleExport}
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "8px 20px",
                    borderRadius: 10,
                    border: "none",
                    background: ACCENT,
                    color: BG,
                    cursor: "pointer",
                    letterSpacing: "0.03em",
                    transition: "transform 0.15s, box-shadow 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-1px)";
                    e.target.style.boxShadow = `0 4px 20px ${ACCENT}40`;
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)";
                    e.target.style.boxShadow = "none";
                  }}
                >
                  ↓ Export CSV
                </button>
                <button
                  onClick={handleReset}
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "8px 16px",
                    borderRadius: 10,
                    border: `1px solid ${BORDER}`,
                    background: "transparent",
                    color: TEXT_DIM,
                    cursor: "pointer",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.borderColor = DANGER;
                    e.target.style.color = DANGER;
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.borderColor = BORDER;
                    e.target.style.color = TEXT_DIM;
                  }}
                >
                  ✕ Reset
                </button>
              </div>
            </div>

            {/* Results count */}
            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12,
                color: TEXT_DIM,
                marginBottom: 12,
              }}
            >
              Showing {filtered.length} of {data.rows.length} records
              {sortCol && (
                <span>
                  {" "}
                  · sorted by <span style={{ color: ACCENT }}>{sortCol}</span> ({sortDir})
                </span>
              )}
            </div>

            {/* Table */}
            <div
              style={{
                borderRadius: 14,
                border: `1px solid ${BORDER}`,
                overflow: "hidden",
                animation: "fadeUp 0.4s ease-out 0.4s both",
              }}
            >
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 13,
                  }}
                >
                  <thead>
                    <tr style={{ background: SURFACE2 }}>
                      <th
                        style={{
                          padding: "14px 16px",
                          textAlign: "left",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 11,
                          fontWeight: 600,
                          color: TEXT_DIM,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          borderBottom: `1px solid ${BORDER}`,
                          width: 40,
                        }}
                      >
                        #
                      </th>
                      {data.headers.map((h) => (
                        <th
                          key={h}
                          className="header-cell"
                          onClick={() => handleSort(h)}
                          style={{
                            padding: "14px 16px",
                            textAlign: "left",
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 11,
                            fontWeight: 600,
                            color: sortCol === h ? ACCENT : TEXT_DIM,
                            textTransform: "uppercase",
                            letterSpacing: "0.08em",
                            borderBottom: `1px solid ${BORDER}`,
                            cursor: "pointer",
                            transition: "color 0.2s",
                            whiteSpace: "nowrap",
                            userSelect: "none",
                          }}
                        >
                          {h}
                          {sortCol === h && <SortArrow direction={sortDir} />}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td
                          colSpan={data.headers.length + 1}
                          style={{
                            padding: 48,
                            textAlign: "center",
                            color: TEXT_DIM,
                            fontSize: 14,
                          }}
                        >
                          No matching records found
                        </td>
                      </tr>
                    ) : (
                      filtered.map((row, ri) => (
                        <>
                          <tr
                            key={row._id}
                            className="table-row"
                            onClick={() =>
                              setExpandedRow(expandedRow === row._id ? null : row._id)
                            }
                            style={{
                              background: ri % 2 === 0 ? "transparent" : `${SURFACE}60`,
                              cursor: "pointer",
                              transition: "background 0.15s",
                              borderBottom:
                                expandedRow === row._id
                                  ? "none"
                                  : `1px solid ${BORDER}20`,
                            }}
                          >
                            <td
                              style={{
                                padding: "12px 16px",
                                fontFamily: "'JetBrains Mono', monospace",
                                fontSize: 11,
                                color: TEXT_DIM,
                              }}
                            >
                              {ri + 1}
                            </td>
                            {data.headers.map((h) => (
                              <td
                                key={h}
                                style={{
                                  padding: "12px 16px",
                                  maxWidth: h.toLowerCase().includes("abstract")
                                    ? 300
                                    : h.toLowerCase().includes("title")
                                    ? 280
                                    : 200,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                  color: h.toLowerCase() === "doi" ? ACCENT : TEXT,
                                  fontFamily:
                                    h.toLowerCase() === "doi" || h.toLowerCase() === "year"
                                      ? "'JetBrains Mono', monospace"
                                      : "'Outfit', sans-serif",
                                  fontSize: 13,
                                }}
                              >
                                {truncate(row[h], 60)}
                              </td>
                            ))}
                          </tr>
                          {expandedRow === row._id && (
                            <tr key={`${row._id}-exp`}>
                              <td
                                colSpan={data.headers.length + 1}
                                style={{
                                  padding: 0,
                                  background: SURFACE,
                                  borderBottom: `1px solid ${BORDER}`,
                                }}
                              >
                                <div
                                  style={{
                                    padding: "20px 24px",
                                    animation: "slideDown 0.3s ease-out",
                                    overflow: "hidden",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "grid",
                                      gridTemplateColumns:
                                        "repeat(auto-fit, minmax(280px, 1fr))",
                                      gap: 16,
                                    }}
                                  >
                                    {data.headers.map((h) => (
                                      <div key={h}>
                                        <div
                                          style={{
                                            fontFamily: "'JetBrains Mono', monospace",
                                            fontSize: 10,
                                            fontWeight: 600,
                                            color: ACCENT,
                                            textTransform: "uppercase",
                                            letterSpacing: "0.1em",
                                            marginBottom: 6,
                                          }}
                                        >
                                          {h}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: 13,
                                            color: TEXT,
                                            lineHeight: 1.6,
                                            wordBreak: "break-word",
                                          }}
                                        >
                                          {row[h] || (
                                            <span style={{ color: TEXT_DIM, fontStyle: "italic" }}>
                                              empty
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div
              style={{
                marginTop: 24,
                padding: "16px 0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: `1px solid ${BORDER}`,
              }}
            >
              <span
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11,
                  color: TEXT_DIM,
                }}
              >
                Source: {fileName}
              </span>
              <span
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11,
                  color: TEXT_DIM,
                }}
              >
                DOI Miner · Mark Totonjie
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
