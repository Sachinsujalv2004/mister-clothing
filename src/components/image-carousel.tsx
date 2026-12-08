"use client";
/* eslint-disable @next/next/no-img-element -- short-lived private S3 URLs must not be proxied through Vercel image optimization */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "./icons";

export type CarouselImage = { id: string; url: string; alt: string };

export function ImageCarousel({ images, onReorder, onDelete, busy = false }: {
  images: CarouselImage[];
  onReorder?: (images: CarouselImage[]) => void;
  onDelete?: (image: CarouselImage) => void;
  busy?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const index = Math.max(0, images.findIndex(image => image.id === selectedId));
  const selected = images[index];

  useEffect(() => {
    const container = strip.current;
    const thumbnail = container?.children[index] as HTMLElement | undefined;
    if (!container || !thumbnail) return;
    // Move only the strip, never the modal or page containing the gallery.
    const left = thumbnail.offsetLeft;
    const right = left + thumbnail.offsetWidth;
    if (left < container.scrollLeft) container.scrollTo({ left, behavior: "instant" });
    else if (right > container.scrollLeft + container.clientWidth)
      container.scrollTo({ left: right - container.clientWidth, behavior: "instant" });
  }, [index, selected?.id]);

  if (!images.length) return <div className="carousel-empty">No photos uploaded</div>;

  const select = (next: number) => setSelectedId(images[(next + images.length) % images.length].id);

  function scrollThumbnails(direction: number) {
    const container = strip.current;
    if (!container) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    container.scrollBy({ left: direction * container.clientWidth * 0.85, behavior: reducedMotion ? "instant" : "smooth" });
  }

  function clearDrag() {
    setDragged(null);
    setOver(null);
  }

  function drop(target: number, source = dragged) {
    clearDrag();
    if (busy || !onReorder || source === null || source === target) return;
    const next = [...images];
    const [moved] = next.splice(source, 1);
    next.splice(target, 0, moved);
    setSelectedId(selected.id);
    onReorder(next);
  }

  return (
    <section className="carousel" aria-label="Product images" tabIndex={0} onKeyDown={event => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        select(index + (event.key === "ArrowRight" ? 1 : -1));
      }
    }}>
      <img className="carousel-image" src={selected.url} alt={selected.alt} decoding="async"/>
      {onDelete && (
        <button className="carousel-photo-delete" type="button" aria-label={`Delete displayed photo ${index + 1}`} disabled={busy} onClick={() => onDelete(selected)}>
          <Trash2 aria-hidden="true" size={20}/>
        </button>
      )}
      {images.length > 1 && (
        <>
          <button className="carousel-control previous" type="button" aria-label="Previous image" onClick={() => select(index - 1)}>‹</button>
          <button className="carousel-control next" type="button" aria-label="Next image" onClick={() => select(index + 1)}>›</button>
          <p className="carousel-count" aria-live="polite">{index + 1} / {images.length}</p>
          <div className="carousel-thumbnail-navigation">
          <button className="carousel-strip-arrow" type="button" aria-label="Scroll to earlier photos" onClick={() => scrollThumbnails(-1)}><ChevronLeft size={20} aria-hidden="true"/></button>
          <div ref={strip} className={`carousel-thumbs ${onReorder ? "reorderable" : ""}`} aria-label="Photo thumbnails">
            {images.map((image, i) => (
              <div className="carousel-photo-thumb" key={image.id} data-carousel-index={i}
                onDragEnter={() => { if (onReorder && !busy) setOver(i); }}
                onDragOver={event => {
                  if (!onReorder || busy) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={event => { event.preventDefault(); drop(i); }}
              >
                <button
                  type="button"
                  className={`carousel-thumb${over === i ? " drag-over" : ""}`}
                  aria-label={`Show image ${i + 1}${i === 0 ? ", cover photo" : ""}`}
                  aria-current={i === index}
                  draggable={Boolean(onReorder) && !busy}
                  onDragStart={event => {
                    if (!onReorder || busy) return;
                    setDragged(i);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={clearDrag}
                  onClick={() => select(i)}
                >
                  <img src={image.url} alt="" width={72} height={72} loading={i > 1 ? "lazy" : "eager"} decoding="async" draggable={false}/>
                  {i === 0 && onReorder && <span className="cover-badge">Cover</span>}
                </button>
                {onDelete && (
                  <button className="carousel-photo-delete" type="button" aria-label={`Delete photo ${i + 1}`} disabled={busy} onClick={() => onDelete(image)}>
                    <Trash2 aria-hidden="true" size={15}/>
                  </button>
                )}
              </div>
            ))}
          </div>
          <button className="carousel-strip-arrow" type="button" aria-label="Scroll to later photos" onClick={() => scrollThumbnails(1)}><ChevronRight size={20} aria-hidden="true"/></button>
          </div>
          {onReorder && <div className="carousel-reorder-tools"><p className="carousel-reorder-help">Swipe to browse. To reorder, select a photo and move it. The first photo is the cover.</p><div><button type="button" disabled={busy || index === 0} onClick={() => drop(index - 1, index)} aria-label="Move selected photo earlier"><ChevronLeft size={16} aria-hidden="true"/>Move earlier</button><button type="button" disabled={busy || index === images.length - 1} onClick={() => drop(index + 1, index)} aria-label="Move selected photo later">Move later<ChevronRight size={16} aria-hidden="true"/></button></div></div>}
        </>
      )}
    </section>
  );
}
