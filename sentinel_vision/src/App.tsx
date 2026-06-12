// import { useState, useRef, useEffect, useCallback } from "react";
// import { useDetectionSocket } from "./hooks/useDetectionSocket";

// // const API = "https://0f30-34-122-101-250.ngrok-free.app";

// const API = "http://localhost:8000";
// const CLASSES = [
//   { key: "accident", label: "Accident", color: "#f87171" },
//   { key: "bike", label: "Bike", color: "#c084fc" },
//   { key: "car", label: "Car", color: "#facc15" },
//   { key: "truck", label: "Truck", color: "#60a5fa" },
//   { key: "person", label: "Person", color: "#4ade80" },
//   { key: "bus", label: "Bus", color: "#f87171" },
// ];

// export default function App() {
//   // const {
//   //   frame,
//   //   detections,
//   //   fps,
//   //   sourceFps,
//   //   paused,
//   //   connected,
//   //   newSnapshot,
//   //   connect,
//   //   disconnect,
//   // } = useDetectionSocket();

//   const {
//     frame,
//     detections,
//     fps,
//     sourceFps,
//     paused,
//     connected,
//     newSnapshot,
//     connect,
//     disconnect,
//     videoRef,
//     canvasRef,
//   } = useDetectionSocket();

//   const [activeSource, setActiveSource] = useState(null);
//   const [fileName, setFileName] = useState(null);
//   const [isPaused, setIsPaused] = useState(false);
//   const [snapshots, setSnapshots] = useState([]); // { filename, label, confidence, timestamp }
//   const [lightboxImg, setLightboxImg] = useState(null); // filename to show full-screen
//   const fileRef = useRef(null);
//   const theme = {
//     bg: "var(--bg)",
//     panel: "var(--panel)",
//     solid: "var(--panel-solid)",
//     soft: "var(--panel-soft)",
//     border: "var(--border)",
//     borderStrong: "var(--border-strong)",
//     text: "var(--text)",
//     textStrong: "var(--text-strong)",
//     muted: "var(--muted)",
//     accent: "var(--accent)",
//     accentSoft: "var(--accent-soft)",
//     shadow: "var(--shadow)",
//   };

//   const loadSnapshots = useCallback(() => {
//     fetch(`${API}/snapshots`)
//       .then((r) => r.json())
//       .then((d) => setSnapshots(d.snapshots || []))
//       .catch(() => {});
//   }, []);

//   // ── Load existing snapshots on mount ──────────────────────────
//   useEffect(() => {
//     loadSnapshots();
//   }, [loadSnapshots]);

//   useEffect(() => {
//     if (!connected && activeSource) {
//       loadSnapshots();
//     }
//   }, [connected, activeSource, loadSnapshots]);

//   // ── When backend signals a new snapshot, prepend it ───────────
//   useEffect(() => {
//     if (!newSnapshot) return;
//     const entry = {
//       filename: newSnapshot,
//       label: newSnapshot.split("_")[1] || "hazard",
//       confidence: parseFloat(newSnapshot.split("_")[2]) || 0,
//       timestamp: Date.now() / 1000,
//       fresh: true, // triggers flash animation
//     };
//     setSnapshots((prev) => [entry, ...prev].slice(0, 30));
//     // remove 'fresh' flag after animation
//     setTimeout(() => {
//       setSnapshots((prev) =>
//         prev.map((s) =>
//           s.filename === entry.filename ? { ...s, fresh: false } : s,
//         ),
//       );
//     }, 800);
//   }, [newSnapshot]);

//   // ── Source control ─────────────────────────────────────────────
//   // const startWebcam = async () => {
//   //   const r = await fetch(`wss://ae7b-34-122-101-250.ngrok-free.app/ws/frames`, {
//   //     method: "POST",
//   //   });
//   //   const d = await r.json();
//   //   if (d.status === "ok") {
//   //     disconnect();
//   //     setActiveSource("webcam");
//   //     connect();
//   //   }
//   // };

//   const startWebcam = async () => {
//     try {
//       disconnect();

//       setFileName(null);
//       setActiveSource("webcam");

//       await connect();
//     } catch (err) {
//       console.error("Failed to start webcam:", err);
//     }
//   };

//   const uploadFile = async (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     setFileName(file.name);
//     const fd = new FormData();
//     fd.append("file", file);
//     const r = await fetch(`${API}/source/file`, { method: "POST", body: fd });
//     const d = await r.json();
//     if (d.status === "ok") {
//       disconnect();
//       setActiveSource("file");
//       connect();
//     }
//   };

//   const handleStop = async () => {
//     await fetch(`${API}/control/stop`, { method: "POST" });
//     disconnect();
//     loadSnapshots();
//     setActiveSource(null);
//     setFileName(null);
//     setIsPaused(false);
//   };

//   const handlePauseToggle = async () => {
//     await fetch(`${API}/control/toggle`, { method: "POST" });
//     setIsPaused((p) => !p);
//   };

//   const counts = detections.reduce((acc, d) => {
//     acc[d.class] = (acc[d.class] || 0) + 1;
//     return acc;
//   }, {});

//   return (
//     <>
//       <video
//         ref={videoRef}
//         autoPlay
//         muted
//         playsInline
//         style={{ display: "none" }}
//       />

//       <canvas ref={canvasRef} style={{ display: "none" }} />

//       {/* Inject keyframes */}
//       <style>{`
//         @keyframes flashIn {
//           0%   { outline: 1px solid rgba(37, 99, 235, 0.22); background: rgba(37, 99, 235, 0.06); }
//           100% { outline: 1px solid transparent; background: transparent; }
//         }
//         @keyframes pulse {
//           0%, 100% { opacity: 1; }
//           50%       { opacity: 0.4; }
//         }
//       `}</style>

//       <div
//         style={{
//           display: "flex",
//           flexDirection: "column",
//           minHeight: "100vh",
//           background: theme.bg,
//           color: theme.text,
//           fontFamily: "var(--font-sans)",
//           padding: 20,
//         }}
//       >
//         {/* ── Header ── */}
//         <header
//           style={{
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "space-between",
//             padding: "18px 22px",
//             border: `1px solid ${theme.border}`,
//             background: theme.panel,
//             borderRadius: 20,
//             boxShadow: theme.shadow,
//             backdropFilter: "blur(18px)",
//           }}
//         >
//           <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
//             <div
//               style={{
//                 width: 30,
//                 height: 30,
//                 borderRadius: 10,
//                 background: "linear-gradient(135deg,#1d4ed8,#60a5fa)",
//                 display: "flex",
//                 alignItems: "center",
//                 justifyContent: "center",
//                 fontSize: 12,
//                 color: "#fff",
//                 boxShadow: "0 12px 24px rgba(37, 99, 235, 0.22)",
//               }}
//             >
//               ⌁
//             </div>
//             <span
//               style={{
//                 fontWeight: 800,
//                 letterSpacing: "0.08em",
//                 fontSize: 12,
//                 color: theme.textStrong,
//               }}
//             >
//               HAZARD<span style={{ color: theme.accent }}>VISION</span>
//             </span>
//           </div>

//           <div
//             style={{
//               display: "flex",
//               alignItems: "center",
//               gap: 10,
//               fontSize: 11,
//             }}
//           >
//             {connected && !isPaused && (
//               <span
//                 style={{
//                   display: "flex",
//                   alignItems: "center",
//                   gap: 5,
//                   animation: "pulse 1.5s ease-in-out infinite",
//                   color: "var(--danger)",
//                   fontWeight: 700,
//                 }}
//               >
//                 ● LIVE
//               </span>
//             )}
//             <span
//               style={{
//                 width: 7,
//                 height: 7,
//                 borderRadius: "50%",
//                 background: connected ? "var(--success)" : "#cbd5e1",
//                 boxShadow: connected ? "0 0 10px rgba(22,163,74,0.35)" : "none",
//                 display: "inline-block",
//                 transition: "all 0.3s",
//               }}
//             />
//             <span
//               style={{
//                 color: connected ? "var(--success)" : theme.muted,
//                 fontWeight: 700,
//                 letterSpacing: "0.05em",
//               }}
//             >
//               {connected ? (isPaused ? "PAUSED" : "STREAMING") : "OFFLINE"}
//             </span>
//             {connected && (
//               <span
//                 style={{
//                   color: theme.text,
//                   background: theme.soft,
//                   padding: "6px 10px",
//                   borderRadius: 999,
//                   border: `1px solid ${theme.border}`,
//                 }}
//               >
//                 Source FPS: {sourceFps || fps}
//               </span>
//             )}
//           </div>
//         </header>

//         {/* ── Main layout ── */}
//         <div
//           style={{
//             flex: 1,
//             display: "flex",
//             overflow: "hidden",
//             gap: 16,
//             marginTop: 16,
//           }}
//         >
//           {/* ── Left: video + controls ── */}
//           <main
//             style={{
//               flex: 1,
//               display: "flex",
//               flexDirection: "column",
//               padding: 0,
//               gap: 14,
//               minWidth: 0,
//             }}
//           >
//             {/* Video frame */}
//             <div
//               style={{
//                 position: "relative",
//                 borderRadius: 20,
//                 overflow: "hidden",
//                 background: "linear-gradient(180deg, #0f172a 0%, #111827 100%)",
//                 aspectRatio: "16/9",
//                 border: `1px solid ${theme.borderStrong}`,
//                 boxShadow: theme.shadow,
//               }}
//             >
//               {frame ? (
//                 <>
//                   <img
//                     src={`data:image/jpeg;base64,${frame}`}
//                     style={{
//                       width: "100%",
//                       height: "100%",
//                       objectFit: "contain",
//                       display: "block",
//                     }}
//                     alt="detection feed"
//                   />
//                   {isPaused && (
//                     <div
//                       style={{
//                         position: "absolute",
//                         inset: 0,
//                         background: "rgba(15, 23, 42, 0.42)",
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                       }}
//                     >
//                       <div
//                         style={{
//                           background: "rgba(255,255,255,0.88)",
//                           border: `1px solid ${theme.border}`,
//                           borderRadius: 999,
//                           padding: "10px 18px",
//                           fontSize: 12,
//                           color: theme.textStrong,
//                           letterSpacing: "0.08em",
//                           boxShadow: theme.shadow,
//                         }}
//                       >
//                         PAUSED · inspect detections
//                       </div>
//                     </div>
//                   )}
//                 </>
//               ) : (
//                 /* ── Idle / stopped screen ── */
//                 <div
//                   style={{
//                     position: "absolute",
//                     inset: 0,
//                     display: "flex",
//                     flexDirection: "column",
//                     alignItems: "center",
//                     justifyContent: "center",
//                     gap: 16,
//                   }}
//                 >
//                   <div
//                     style={{ fontSize: 42, opacity: 0.14, color: "#94a3b8" }}
//                   >
//                     ⌁
//                   </div>
//                   <div
//                     style={{
//                       fontSize: 12,
//                       letterSpacing: "0.12em",
//                       color: theme.muted,
//                       textTransform: "uppercase",
//                     }}
//                   >
//                     {activeSource ? "Stream ended" : "No input source"}
//                   </div>
//                   {!connected && (
//                     <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
//                       <CtrlBtn
//                         onClick={startWebcam}
//                         accent="#3b82f6"
//                         icon="◉"
//                         label="Webcam"
//                       />
//                       <CtrlBtn
//                         onClick={() => fileRef.current?.click()}
//                         accent="#8b5cf6"
//                         icon="▲"
//                         label="Upload Video"
//                       />
//                       <input
//                         ref={fileRef}
//                         type="file"
//                         accept="video/*"
//                         style={{ display: "none" }}
//                         onChange={uploadFile}
//                       />
//                     </div>
//                   )}
//                 </div>
//               )}

//               {/* Corner brackets */}
//               {["tl", "tr", "bl", "br"].map((c) => (
//                 <div
//                   key={c}
//                   style={{
//                     position: "absolute",
//                     top: c[0] === "t" ? 10 : "auto",
//                     bottom: c[0] === "b" ? 10 : "auto",
//                     left: c[1] === "l" ? 10 : "auto",
//                     right: c[1] === "r" ? 10 : "auto",
//                     width: 16,
//                     height: 16,
//                     borderTop:
//                       c[0] === "t"
//                         ? "1px solid rgba(255,255,255,0.26)"
//                         : "none",
//                     borderBottom:
//                       c[0] === "b"
//                         ? "1px solid rgba(255,255,255,0.26)"
//                         : "none",
//                     borderLeft:
//                       c[1] === "l"
//                         ? "1px solid rgba(255,255,255,0.26)"
//                         : "none",
//                     borderRight:
//                       c[1] === "r"
//                         ? "1px solid rgba(255,255,255,0.26)"
//                         : "none",
//                     borderRadius: 0,
//                   }}
//                 />
//               ))}
//             </div>

//             {/* Controls row */}
//             {connected ? (
//               <div style={{ display: "flex", gap: 8 }}>
//                 <CtrlBtn
//                   onClick={handlePauseToggle}
//                   accent={isPaused ? "#facc15" : "#60a5fa"}
//                   icon={isPaused ? "▶" : "⏸"}
//                   label={isPaused ? "Resume" : "Pause"}
//                 />
//                 <CtrlBtn
//                   onClick={handleStop}
//                   accent="#f87171"
//                   icon="■"
//                   label="Stop & Release Camera"
//                 />
//               </div>
//             ) : frame === null && activeSource === null ? null : (
//               <div style={{ display: "flex", gap: 8 }}>
//                 <CtrlBtn
//                   onClick={startWebcam}
//                   accent="#3b82f6"
//                   icon="◉"
//                   label="Webcam"
//                 />
//                 <CtrlBtn
//                   onClick={() => fileRef.current?.click()}
//                   accent="#8b5cf6"
//                   icon="▲"
//                   label={
//                     fileName ? fileName.slice(0, 22) + "…" : "Upload Video"
//                   }
//                 />
//                 <input
//                   ref={fileRef}
//                   type="file"
//                   accept="video/*"
//                   style={{ display: "none" }}
//                   onChange={uploadFile}
//                 />
//               </div>
//             )}

//             {/* ── Hazard Gallery ── */}
//             <div style={{ flex: 1, minHeight: 0 }}>
//               <div
//                 style={{
//                   fontSize: 10,
//                   color: theme.muted,
//                   letterSpacing: "0.14em",
//                   textTransform: "uppercase",
//                   marginBottom: 10,
//                   display: "flex",
//                   alignItems: "center",
//                   gap: 8,
//                 }}
//               >
//                 <span
//                   style={{
//                     width: 6,
//                     height: 6,
//                     borderRadius: "50%",
//                     background:
//                       snapshots.length > 0 ? "var(--danger)" : "#cbd5e1",
//                     boxShadow:
//                       snapshots.length > 0
//                         ? "0 0 8px rgba(239,68,68,0.24)"
//                         : "none",
//                     display: "inline-block",
//                   }}
//                 />
//                 Hazard Captures
//                 <span
//                   style={{
//                     marginLeft: 2,
//                     background: theme.soft,
//                     color: theme.textStrong,
//                     fontSize: 10,
//                     padding: "2px 8px",
//                     borderRadius: 999,
//                     border: `1px solid ${theme.border}`,
//                   }}
//                 >
//                   {snapshots.length}
//                 </span>
//               </div>

//               {snapshots.length === 0 ? (
//                 <div
//                   style={{
//                     height: 90,
//                     border: `1px dashed ${theme.borderStrong}`,
//                     borderRadius: 16,
//                     display: "flex",
//                     alignItems: "center",
//                     justifyContent: "center",
//                     fontSize: 12,
//                     color: theme.muted,
//                     background: theme.panel,
//                   }}
//                 >
//                   No hazards detected yet
//                 </div>
//               ) : (
//                 <div
//                   style={{
//                     display: "grid",
//                     gridTemplateColumns:
//                       "repeat(auto-fill, minmax(140px, 1fr))",
//                     gap: 8,
//                     maxHeight: 260,
//                     overflowY: "auto",
//                   }}
//                 >
//                   {snapshots.map((s) => (
//                     <HazardCard
//                       key={s.filename}
//                       snap={s}
//                       api={API}
//                       fresh={s.fresh}
//                       onClick={() => setLightboxImg(s.filename)}
//                     />
//                   ))}
//                 </div>
//               )}
//             </div>
//           </main>

//           {/* ── Right sidebar ── */}
//           <aside
//             style={{
//               width: 220,
//               borderLeft: `1px solid ${theme.border}`,
//               background: theme.panel,
//               display: "flex",
//               flexDirection: "column",
//               padding: 14,
//               gap: 14,
//               overflowY: "auto",
//               borderRadius: 20,
//               boxShadow: theme.shadow,
//             }}
//           >
//             {/* Stats */}
//             <div
//               style={{
//                 display: "grid",
//                 gridTemplateColumns: "1fr 1fr",
//                 gap: 8,
//               }}
//             >
//               <MiniStat
//                 label="Objects"
//                 value={detections.length}
//                 color="#60a5fa"
//               />
//               <MiniStat
//                 label="Source FPS"
//                 value={sourceFps || fps}
//                 color="#4ade80"
//               />
//               <MiniStat
//                 label="Alerts"
//                 value={snapshots.length}
//                 color="#f87171"
//               />
//               <MiniStat
//                 label="Status"
//                 value={connected ? (isPaused ? "HOLD" : "LIVE") : "OFF"}
//                 color={
//                   connected ? (isPaused ? "#facc15" : "#4ade80") : "#374151"
//                 }
//               />
//             </div>

//             <div style={{ borderTop: `1px solid ${theme.border}` }} />

//             {/* Class legend */}
//             <div>
//               <div
//                 style={{
//                   fontSize: 10,
//                   color: theme.muted,
//                   letterSpacing: "0.14em",
//                   marginBottom: 8,
//                   textTransform: "uppercase",
//                 }}
//               >
//                 Classes
//               </div>
//               {CLASSES.map((cls) => {
//                 const n = counts[cls.key] || 0;
//                 return (
//                   <div
//                     key={cls.key}
//                     style={{
//                       display: "flex",
//                       alignItems: "center",
//                       justifyContent: "space-between",
//                       padding: "6px 0",
//                       borderBottom: `1px solid ${theme.border}`,
//                       opacity: n > 0 ? 1 : 0.42,
//                       transition: "opacity 0.2s",
//                     }}
//                   >
//                     <div
//                       style={{ display: "flex", alignItems: "center", gap: 7 }}
//                     >
//                       <span
//                         style={{
//                           width: 7,
//                           height: 7,
//                           borderRadius: 2,
//                           background: n > 0 ? cls.color : "#1e2a38",
//                           boxShadow: n > 0 ? `0 0 5px ${cls.color}70` : "none",
//                           flexShrink: 0,
//                           transition: "all 0.2s",
//                         }}
//                       />
//                       <span style={{ fontSize: 11, color: theme.text }}>
//                         {cls.label}
//                       </span>
//                     </div>
//                     <span
//                       style={{
//                         fontSize: 12,
//                         fontWeight: 600,
//                         minWidth: 16,
//                         textAlign: "right",
//                         color: n > 0 ? cls.color : theme.muted,
//                         transition: "color 0.2s",
//                       }}
//                     >
//                       {n}
//                     </span>
//                   </div>
//                 );
//               })}
//             </div>

//             <div style={{ borderTop: `1px solid ${theme.border}` }} />

//             {/* Per-frame list */}
//             <div>
//               <div
//                 style={{
//                   fontSize: 10,
//                   color: theme.muted,
//                   letterSpacing: "0.14em",
//                   marginBottom: 8,
//                   textTransform: "uppercase",
//                 }}
//               >
//                 {isPaused ? "Frozen frame" : "Current frame"}
//               </div>
//               {detections.length === 0 ? (
//                 <div style={{ fontSize: 11, color: theme.muted }}>
//                   No detections
//                 </div>
//               ) : (
//                 detections.map((d, i) => {
//                   const cls = CLASSES.find((c) => c.key === d.class);
//                   return (
//                     <div
//                       key={i}
//                       style={{
//                         display: "flex",
//                         justifyContent: "space-between",
//                         alignItems: "center",
//                         fontSize: 11,
//                         padding: "6px 0",
//                         borderBottom: `1px solid ${theme.border}`,
//                         color: cls?.color || "#94a3b8",
//                       }}
//                     >
//                       <span>{d.class}</span>
//                       <span
//                         style={{
//                           background: theme.soft,
//                           padding: "2px 6px",
//                           borderRadius: 999,
//                           fontSize: 10,
//                           color: theme.textStrong,
//                         }}
//                       >
//                         {(d.confidence * 100).toFixed(0)}%
//                       </span>
//                     </div>
//                   );
//                 })
//               )}
//             </div>

//             {activeSource && (
//               <div style={{ marginTop: "auto" }}>
//                 <div
//                   style={{
//                     fontSize: 10,
//                     background: theme.soft,
//                     border: `1px solid ${theme.border}`,
//                     borderRadius: 999,
//                     padding: "8px 10px",
//                     color: theme.text,
//                     display: "flex",
//                     alignItems: "center",
//                     gap: 6,
//                   }}
//                 >
//                   <span style={{ color: theme.accent }}>
//                     {activeSource === "webcam" ? "●" : "▸"}
//                   </span>
//                   {activeSource === "webcam" ? "Live webcam" : fileName}
//                 </div>
//               </div>
//             )}
//           </aside>
//         </div>
//       </div>

//       {/* ── Lightbox ── */}
//       {lightboxImg && (
//         <div
//           onClick={() => setLightboxImg(null)}
//           style={{
//             position: "fixed",
//             inset: 0,
//             zIndex: 999,
//             background: "rgba(0,0,0,0.88)",
//             display: "flex",
//             flexDirection: "column",
//             alignItems: "center",
//             justifyContent: "center",
//             gap: 14,
//             cursor: "zoom-out",
//           }}
//         >
//           <img
//             src={`${API}/snapshots/${lightboxImg}`}
//             style={{
//               maxWidth: "90vw",
//               maxHeight: "80vh",
//               borderRadius: 10,
//               border: "1px solid #1e3a5f",
//             }}
//             alt="hazard capture"
//           />
//           <div style={{ fontSize: 11, color: "#4b5563" }}>
//             {lightboxImg} · click anywhere to close
//           </div>
//         </div>
//       )}
//     </>
//   );
// }

// // ── Sub-components ─────────────────────────────────────────────

// function HazardCard({ snap, api, fresh, onClick }) {
//   const conf = snap.confidence ? `${(snap.confidence * 100).toFixed(0)}%` : "";
//   const time = snap.timestamp
//     ? new Date(snap.timestamp * 1000).toLocaleTimeString([], {
//         hour: "2-digit",
//         minute: "2-digit",
//         second: "2-digit",
//       })
//     : "";

//   return (
//     <div
//       onClick={onClick}
//       style={{
//         borderRadius: 16,
//         overflow: "hidden",
//         cursor: "pointer",
//         border: "1px solid var(--border)",
//         background: "var(--panel-solid)",
//         transition: "border-color 0.2s, transform 0.15s, box-shadow 0.2s",
//         animation: fresh ? "flashIn 0.8s ease-out" : "none",
//         position: "relative",
//         boxShadow: "0 10px 24px rgba(15, 23, 42, 0.05)",
//       }}
//       onMouseEnter={(e) => {
//         e.currentTarget.style.borderColor = "rgba(37, 99, 235, 0.28)";
//         e.currentTarget.style.boxShadow = "0 16px 30px rgba(15, 23, 42, 0.1)";
//         e.currentTarget.style.transform = "scale(1.02)";
//       }}
//       onMouseLeave={(e) => {
//         e.currentTarget.style.borderColor = "var(--border)";
//         e.currentTarget.style.boxShadow = "0 10px 24px rgba(15, 23, 42, 0.05)";
//         e.currentTarget.style.transform = "scale(1)";
//       }}
//     >
//       <img
//         src={`${api}/snapshots/${snap.filename}`}
//         style={{
//           width: "100%",
//           aspectRatio: "16/9",
//           objectFit: "cover",
//           display: "block",
//         }}
//         alt={snap.label}
//         loading="lazy"
//       />
//       <div style={{ padding: "5px 7px" }}>
//         <div
//           style={{
//             display: "flex",
//             justifyContent: "space-between",
//             alignItems: "center",
//           }}
//         >
//           <span
//             style={{
//               fontSize: 10,
//               color: "var(--text-strong)",
//               textTransform: "uppercase",
//               letterSpacing: "0.06em",
//             }}
//           >
//             {snap.label}
//           </span>
//           {conf && (
//             <span
//               style={{
//                 fontSize: 10,
//                 color: "var(--text-strong)",
//                 background: "var(--accent-soft)",
//                 padding: "2px 7px",
//                 borderRadius: 999,
//               }}
//             >
//               {conf}
//             </span>
//           )}
//         </div>
//         <div style={{ fontSize: 9, color: "var(--muted)", marginTop: 2 }}>
//           {time}
//         </div>
//       </div>
//       {fresh && (
//         <div
//           style={{
//             position: "absolute",
//             top: 5,
//             right: 5,
//             background: "var(--accent)",
//             color: "#fff",
//             fontSize: 8,
//             padding: "2px 5px",
//             borderRadius: 3,
//             fontWeight: 700,
//             letterSpacing: "0.08em",
//           }}
//         >
//           NEW
//         </div>
//       )}
//     </div>
//   );
// }

// function CtrlBtn({ onClick, accent, icon, label }) {
//   return (
//     <button
//       onClick={onClick}
//       style={{
//         display: "flex",
//         alignItems: "center",
//         gap: 7,
//         padding: "10px 14px",
//         borderRadius: 999,
//         cursor: "pointer",
//         border: `1px solid ${accent}26`,
//         background: "rgba(255,255,255,0.9)",
//         color: accent,
//         fontSize: 12,
//         letterSpacing: "0.04em",
//         fontFamily: "inherit",
//         transition:
//           "transform 0.15s, background 0.15s, border-color 0.15s, box-shadow 0.15s",
//         boxShadow: "0 10px 24px rgba(15, 23, 42, 0.05)",
//       }}
//       onMouseEnter={(e) => {
//         e.currentTarget.style.background = `${accent}10`;
//         e.currentTarget.style.borderColor = `${accent}40`;
//         e.currentTarget.style.transform = "translateY(-1px)";
//       }}
//       onMouseLeave={(e) => {
//         e.currentTarget.style.background = "rgba(255,255,255,0.9)";
//         e.currentTarget.style.borderColor = `${accent}26`;
//         e.currentTarget.style.transform = "translateY(0)";
//       }}
//     >
//       <span>{icon}</span>
//       <span>{label}</span>
//     </button>
//   );
// }

// function MiniStat({ label, value, color }) {
//   return (
//     <div
//       style={{
//         background: "rgba(255,255,255,0.9)",
//         border: "1px solid var(--border)",
//         borderRadius: 16,
//         padding: "10px 11px",
//         boxShadow: "0 10px 22px rgba(15, 23, 42, 0.04)",
//       }}
//     >
//       <div
//         style={{
//           fontSize: 9,
//           color: "var(--muted)",
//           textTransform: "uppercase",
//           letterSpacing: "0.1em",
//           marginBottom: 3,
//         }}
//       >
//         {label}
//       </div>
//       <div
//         style={{
//           fontSize: 20,
//           fontWeight: 700,
//           color,
//           fontVariantNumeric: "tabular-nums",
//         }}
//       >
//         {value}
//       </div>
//     </div>
//   );
// }

import { useState, useRef } from "react";
import { useVideoUpload } from "./hooks/useVideoUpload";
import { useWebcamWS } from "./hooks/useWebcamWS";
import { useBackendStream } from "./hooks/useBackendStream";
import UploadPlaceholder from "./components/video/UploadPlaceholder";
import VideoPlayer from "./components/video/VideoPlayer";
import WebcamCanvas from "./components/video/WebcamCanvas";
import MetricsPanel from "./components/panels/MetricsPanel";
import LabelsPanel from "./components/panels/LabelsPanel";
import AccidentAlert from "./components/panels/AccidentAlert";
import GalleryGrid from "./components/gallery/GalleryGrid";
import ActionButtons from "./components/controls/ActionButtons";
import type { StreamMode } from "./types/detection";

const API = "http://localhost:8000";

export default function App() {
  const [mode, setMode] = useState<StreamMode>("idle");
  const videoRef = useRef<HTMLVideoElement>(null!);
  const canvasRef = useRef<HTMLCanvasElement>(null!);

  const upload = useVideoUpload();
  const webcam = useWebcamWS(videoRef, canvasRef);
  const backend = useBackendStream();

  const handleFileSelect = async (file: File) => {
    setMode("uploading");
    await upload.upload(file);
  };

  const handleWebcam = () => {
    setMode("webcam-live");
    webcam.start();
  };

  const handleBackendCam = () => {
    setMode("backend-cam");
    backend.start();
  };

  const handleStop = () => {
    webcam.stop();
    backend.stop();
    upload.reset();
    setMode("idle");
  };

  // Reflect upload status transitions into mode
  const effectiveMode: StreamMode = (() => {
    if (mode === "uploading" && upload.status === "uploading")
      return "uploading";
    if (mode === "uploading" && upload.status === "processing")
      return "processing";
    if (
      (mode === "uploading" || mode === "processing") &&
      upload.status === "streaming"
    )
      return "streaming-video";
    return mode;
  })();

  const accidentActive =
    webcam.meta?.accident === true || backend.meta?.accident === true;

  return (
    <div className="app-shell">
      {/* ── Header ──────────────────────────────────── */}
      <header className="top-bar">
        <span className="logo">
          Sentinel<em>Vision</em>
        </span>
        <span className={`status-badge status-badge--${effectiveMode}`}>
          {effectiveMode.replace("-", " ")}
        </span>
        <div className="top-bar-spacer" />
        {accidentActive && (
          <span className="top-bar-alert">⚠ ACCIDENT DETECTED</span>
        )}
      </header>

      <main className="content-grid">
        {/* ── Left: Video Area ──────────────────────── */}
        <section className="video-area">
          <ActionButtons
            onUploadVideo={handleFileSelect}
            onStartWebcam={handleWebcam}
            onBackendCam={handleBackendCam}
            onStop={handleStop}
            activeMode={effectiveMode}
          />

          {effectiveMode === "uploading" || effectiveMode === "processing" ? (
            <UploadPlaceholder
              processed={upload.processedFrames}
              total={upload.totalFrames}
              status={upload.status}
            />
          ) : effectiveMode === "streaming-video" && upload.jobId ? (
            <VideoPlayer
              src={`${API}/api/stream/video/${upload.jobId}`}
              latencyMs={0}
            />
          ) : effectiveMode === "webcam-live" ? (
            <WebcamCanvas
              canvasRef={canvasRef}
              videoRef={videoRef}
              latencyMs={webcam.meta?.latency_ms ?? 0}
            />
          ) : effectiveMode === "backend-cam" ? (
            <VideoPlayer
              src={`${API}/api/stream/backend-cam`}
              latencyMs={backend.meta?.latency_ms ?? 0}
            />
          ) : (
            <div className="idle-placeholder">
              <div className="idle-icon">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                  <circle
                    cx="24"
                    cy="24"
                    r="22"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    opacity="0.3"
                  />
                  <path
                    d="M18 16L30 24L18 32V16Z"
                    fill="currentColor"
                    opacity="0.4"
                  />
                </svg>
              </div>
              <p className="idle-title">No stream active</p>
              <p className="idle-sub">
                Upload a video or connect a camera to begin detection.
              </p>
            </div>
          )}

          {accidentActive && (
            <AccidentAlert
              type={
                webcam.meta?.accident_type ??
                backend.meta?.accident_type ??
                null
              }
            />
          )}
        </section>

        {/* ── Right: Side Panel ─────────────────────── */}
        <aside className="side-panel">
          <MetricsPanel
            fps={effectiveMode === "webcam-live" ? webcam.fps : backend.fps}
            accidents={upload.accidents.length + (webcam.accidentCount ?? 0)}
            latencyMs={webcam.meta?.latency_ms ?? backend.meta?.latency_ms ?? 0}
            mode={effectiveMode}
          />
          <LabelsPanel
            labelCounts={upload.labelCounts}
            liveDetections={
              webcam.meta?.detections ?? backend.meta?.detections ?? []
            }
          />
        </aside>
      </main>

      {/* ── Gallery ───────────────────────────────── */}
      {upload.accidents.length > 0 && (
        <section className="gallery-section">
          <h2>Detected Accidents</h2>
          <GalleryGrid frames={upload.accidents} />
        </section>
      )}
    </div>
  );
}
