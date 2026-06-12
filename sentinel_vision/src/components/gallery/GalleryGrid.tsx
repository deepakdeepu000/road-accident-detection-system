// src/components/gallery/GalleryGrid.tsx
import type { AccidentFrame } from "../../types/detection";
import AccidentCard from "./AccidentCard";

interface Props {
  frames: AccidentFrame[];
}

export default function GalleryGrid({ frames }: Props) {
  if (frames.length === 0) return null;

  return (
    <div className="gallery-grid">
      {frames.map((frame) => (
        <AccidentCard key={`${frame.frame_index}-${frame.timestamp_ms}`} frame={frame} />
      ))}
    </div>
  );
}