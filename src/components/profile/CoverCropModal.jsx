import { useState, useEffect, useRef } from "react";
import { Loader2, X, Move } from "lucide-react";

export function CoverCropModal({
  isOpen,
  imageSrc,
  fileType = "image/jpeg",
  onClose,
  onConfirm,
  viewportWidth = 300,
  viewportHeight = 100,
  outputWidth = 1200,
  outputHeight = 400
}) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(false);

  const [touchStartDist, setTouchStartDist] = useState(0);
  const [touchStartZoom, setTouchStartZoom] = useState(1);
  const [imgDims, setImgDims] = useState({ width: viewportWidth, height: viewportHeight });

  const viewportRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    // Reset state when opening
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    setLoading(false);
  }, [isOpen]);

  // Adjust wheel zoom
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e) => {
      e.preventDefault();
      setZoom((p) => Math.min(Math.max(p + (e.deltaY < 0 ? 0.08 : -0.08), 1), 3));
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isOpen, imageSrc]);

  if (!isOpen) return null;

  const handleImageLoad = (e) => {
    const { naturalWidth: nw, naturalHeight: nh } = e.target;
    // The viewport is dynamic based on props
    const vw = viewportWidth;
    const vh = viewportHeight;
    
    // Scale image so it covers the viewport perfectly
    const scaleWidth = vw / nw;
    const scaleHeight = vh / nh;
    const minScale = Math.max(scaleWidth, scaleHeight);

    setImgDims({
      width: nw * minScale,
      height: nh * minScale,
    });
  };

  // Drag handlers
  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => setIsDragging(false);

  // Touch handlers
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y,
      });
      setTouchStartDist(0);
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      setTouchStartDist(Math.sqrt(dx * dx + dy * dy));
      setTouchStartZoom(zoom);
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && isDragging) {
      setPosition({
        x: e.touches[0].clientX - dragStart.x,
        y: e.touches[0].clientY - dragStart.y,
      });
    } else if (e.touches.length === 2 && touchStartDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const newZoom = touchStartZoom * (dist / touchStartDist);
      setZoom(Math.min(Math.max(newZoom, 1), 3));
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    setTouchStartDist(0);
  };

  const handleSave = async () => {
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) {
      alert("Cloudinary upload worker URL is missing from environment config.");
      return;
    }

    setLoading(true);
    try {
      const img = new Image();
      img.src = imageSrc;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });

      const { naturalWidth: nw, naturalHeight: nh } = img;
      
      // Calculate min scale as during render
      const vw = viewportWidth;
      const vh = viewportHeight;
      const scaleWidth = vw / nw;
      const scaleHeight = vh / nh;
      const minScale = Math.max(scaleWidth, scaleHeight);
      
      const dispW = nw * minScale;
      const dispH = nh * minScale;

      // Canvas aspect ratio from props
      const canvasWidth = outputWidth;
      const canvasHeight = outputHeight;
      
      const canvas = document.createElement("canvas");
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext("2d");
      
      // Fill canvas background
      ctx.fillStyle = "#0c0c0c";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      
      // Move to center of canvas
      ctx.translate(canvasWidth / 2, canvasHeight / 2);
      
      // Translate crop scale factor (from preview viewport to output canvas)
      const sf = canvasWidth / vw;
      
      ctx.translate(position.x * sf, position.y * sf);
      ctx.scale(zoom * sf, zoom * sf);
      
      // Draw centered image
      ctx.drawImage(img, -dispW / 2, -dispH / 2, dispW, dispH);

      // Convert canvas to blob
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, fileType, 0.95)
      );

      if (!blob) throw new Error("Canvas cropping failed");

      // Upload to worker
      const fd = new FormData();
      fd.append("file", new File([blob], "cover.jpg", { type: fileType }));
      
      const res = await fetch(workerUrl, {
        method: "POST",
        body: fd,
      });

      const data = await res.json();
      if (!data.secure_url) {
        throw new Error(data.error || "Failed to retrieve secure URL from upload");
      }

      await onConfirm(data.secure_url);
    } catch (err) {
      console.error("[CoverCropModal] Error cropping and uploading:", err);
      alert(err.message || "Failed to crop and upload cover image.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-md bg-[#151515] border border-[#272727] rounded-xl overflow-hidden shadow-2xl">
        {/* Red accent line */}
        <div className="h-1 w-full bg-gradient-to-r from-[#D0021B] via-[#D0021B]/60 to-transparent" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-bottom border-[#272727]">
          <div>
            <h3 className="font-display font-bold text-lg text-white uppercase tracking-wider">
              Crop Cover Photo
            </h3>
            <p className="text-xs text-[#888] mt-0.5">
              Drag to reposition • Pinch or scroll to zoom
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-[#888] hover:text-white transition-colors"
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex flex-col items-center justify-center gap-6">
          {/* Viewport container */}
          <div
            ref={viewportRef}
            className="relative bg-[#0c0c0c] border-2 border-[#272727] rounded-md overflow-hidden cursor-move flex items-center justify-center shadow-inner"
            style={{ width: `${viewportWidth}px`, height: `${viewportHeight}px` }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Viewport Guideline borders */}
            <div className="absolute inset-0 border border-white/10 pointer-events-none z-10" />

            {/* Helper label when hover/active */}
            <div className="absolute bottom-2 right-2 bg-black/75 px-1.5 py-0.5 rounded text-[9px] text-[#888] flex items-center gap-1 z-10 pointer-events-none">
              <Move size={8} /> Drag to adjust
            </div>

            {/* Dragged Image */}
            <img
              src={imageSrc}
              alt="Crop Source"
              onLoad={handleImageLoad}
              style={{
                width: imgDims.width,
                height: imgDims.height,
                transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
                transformOrigin: "center center",
                maxWidth: "none",
                maxHeight: "none",
                userSelect: "none",
                pointerEvents: "none",
              }}
            />
          </div>

          {/* Zoom controls */}
          <div className="w-full flex flex-col gap-2">
            <div className="flex justify-between text-xs text-[#888] px-1 font-semibold uppercase tracking-wider">
              <span>Zoom</span>
              <span className="text-[#D0021B]">{Math.round(zoom * 100)}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-full accent-[#D0021B] cursor-pointer"
              disabled={loading}
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center gap-3 px-6 py-4 bg-[#1c1c1c] border-t border-[#272727]">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-[#272727] text-[#888] hover:text-white rounded-md text-sm font-semibold uppercase tracking-wider transition-colors"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#D0021B] hover:bg-[#a80015] disabled:bg-[#D0021B]/40 text-white rounded-md text-sm font-semibold uppercase tracking-wider transition-colors"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Uploading...
              </>
            ) : (
              "Save Cover"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
