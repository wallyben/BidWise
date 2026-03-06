/**
 * Blueprint viewer: displays page thumbnails with detection bounding box overlays.
 * Phase 4: visual confirmation of AI detections.
 */
import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";

// Generate a deterministic color for a detection class
function classColor(cls) {
  const colors = [
    "#EF4444", "#F97316", "#EAB308", "#22C55E",
    "#06B6D4", "#3B82F6", "#8B5CF6", "#EC4899",
  ];
  let hash = 0;
  for (let i = 0; i < cls.length; i++) {
    hash = cls.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function BoundingBoxOverlay({ detections, imageRef }) {
  if (!detections || !imageRef.current) return null;
  const { width, height } = imageRef.current.getBoundingClientRect();

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {detections.map((det, idx) => {
        const { x1, y1, x2, y2 } = det.bbox;
        const color = classColor(det.class);
        const rx = x1 * width;
        const ry = y1 * height;
        const rw = (x2 - x1) * width;
        const rh = (y2 - y1) * height;
        return (
          <g key={idx}>
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeDasharray={det.confidence < 0.7 ? "4 2" : "none"}
            />
            <rect x={rx} y={ry - 16} width={rw} height={16} fill={color} fillOpacity={0.85} />
            <text
              x={rx + 3}
              y={ry - 3}
              fill="white"
              fontSize={10}
              fontFamily="monospace"
            >
              {det.class} {Math.round(det.confidence * 100)}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function BlueprintViewer({ pages }) {
  const [currentPage, setCurrentPage] = useState(0);
  const [showOverlays, setShowOverlays] = useState(true);
  const [imgRef, setImgRef] = useState({ current: null });

  if (!pages || pages.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400 text-sm">
        No blueprint pages. Upload a PDF to get started.
      </div>
    );
  }

  const page = pages[currentPage];
  const detections = page.detection_results || [];

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
            disabled={currentPage === 0}
            className="p-1.5 rounded border border-gray-200 disabled:opacity-40 hover:bg-gray-100"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <span className="text-sm text-gray-600">
            Page {currentPage + 1} of {pages.length}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
            disabled={currentPage === pages.length - 1}
            className="p-1.5 rounded border border-gray-200 disabled:opacity-40 hover:bg-gray-100"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
        {detections.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showOverlays}
              onChange={(e) => setShowOverlays(e.target.checked)}
              className="rounded"
            />
            Show detections ({detections.length})
          </label>
        )}
      </div>

      {/* Image */}
      <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
        <img
          src={page.image_url}
          alt={`Page ${currentPage + 1}`}
          className="w-full object-contain"
          ref={(el) => setImgRef({ current: el })}
          onError={(e) => {
            e.target.src = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZjNmNGY2Ii8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOWNhM2FmIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+Qmx1ZXByaW50IFByZXZpZXc8L3RleHQ+PC9zdmc+";
          }}
        />
        {showOverlays && detections.length > 0 && (
          <BoundingBoxOverlay detections={detections} imageRef={imgRef} />
        )}
      </div>

      {/* Page thumbnails */}
      {pages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {pages.map((p, idx) => (
            <button
              key={p.id}
              onClick={() => setCurrentPage(idx)}
              className={`shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                idx === currentPage ? "border-accent" : "border-gray-200 hover:border-gray-400"
              }`}
            >
              <img src={p.thumbnail_url || p.image_url} alt={`Page ${idx + 1}`} className="h-16 w-24 object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
