"use client";

import { useEffect, useRef } from "react";

const WIDTH = 600;
const HEIGHT = 180;

export default function SignaturePad({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const activePointer = useRef<number | null>(null);
  const lastEmitted = useRef("");
  const generation = useRef(0);

  useEffect(() => {
    if (value === lastEmitted.current) return;
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const current = ++generation.current;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    if (!value) { lastEmitted.current = ""; return; }
    const image = new Image();
    image.onload = () => {
      if (generation.current !== current) return;
      context.drawImage(image, 0, 0, WIDTH, HEIGHT);
      lastEmitted.current = value;
    };
    image.src = value;
  }, [value]);

  const position = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - box.left) * WIDTH / box.width, y: (event.clientY - box.top) * HEIGHT / box.height };
  };

  const finish = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== event.pointerId) return;
    activePointer.current = null;
    const element = event.currentTarget;
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    const image = element.toDataURL("image/png");
    lastEmitted.current = image;
    onChange(image);
  };

  return <div className="mobile-signature">
    <label>{label}</label>
    <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-label={label}
      onPointerDown={(event) => {
        event.preventDefault();
        if (activePointer.current !== null) return;
        generation.current++;
        activePointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        const { x, y } = position(event);
        const context = event.currentTarget.getContext("2d")!;
        context.strokeStyle = "#20242a";
        context.fillStyle = "#20242a";
        context.lineWidth = 2.5;
        context.lineCap = "round";
        context.lineJoin = "round";
        context.beginPath();
        context.moveTo(x, y);
        context.beginPath();
        context.arc(x, y, 1.25, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.moveTo(x, y);
      }}
      onPointerMove={(event) => {
        if (activePointer.current !== event.pointerId) return;
        event.preventDefault();
        const { x, y } = position(event);
        const context = event.currentTarget.getContext("2d")!;
        context.lineTo(x, y);
        context.stroke();
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    />
    <button className="secondary-button" type="button" onClick={() => {
      generation.current++;
      activePointer.current = null;
      canvas.current?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT);
      lastEmitted.current = "";
      onChange("");
    }}>Neu unterschreiben</button>
  </div>;
}
