"use client";

import {useEffect, useRef} from "react";

const rendered = new Map<string, Promise<HTMLCanvasElement>>();

// Draw each original once. Only white connected to the outer edge is transparent.
function portrait(src: string) {
  const existing = rendered.get(src);
  if (existing) return existing;
  const image = new Image();
  image.src = src;
  const ready = image.decode().then(() => {
    const canvas = document.createElement("canvas");
    const size = canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    const king = src.endsWith("king.jpg");
    ctx.fillStyle = "white";
    ctx.fillRect(0,0,size,size);
    if (king) ctx.drawImage(image,110,534,740,740,0,0,size,size);
    else ctx.drawImage(image,0,316,864,864,8,8,240,240);
    const pixels = ctx.getImageData(0,0,size,size);
    const rgba = pixels.data;
    const stack = [0];
    while (stack.length) {
      const p = stack.pop()!;
      if (p < 0 || p >= size*size || !rgba[p*4+3] || rgba[p*4] < 178) continue;
      rgba[p*4+3] = 0;
      if (p%size) stack.push(p-1);
      if (p%size !== size-1) stack.push(p+1);
      stack.push(p-size,p+size);
    }
    ctx.putImageData(pixels,0,0);
    return canvas;
  });
  rendered.set(src,ready);
  return ready;
}

export function Portrait({name}:{name:string}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const src = name === "國王老師" ? "/portraits/king.jpg" : "/portraits/abao.jpg";
  useEffect(() => {
    let live = true;
    const ctx = ref.current?.getContext("2d");
    ctx?.clearRect(0,0,256,256);
    portrait(src).then(canvas => {
      if (live) ctx?.drawImage(canvas,0,0);
    }).catch(() => rendered.delete(src));
    return () => { live = false };
  },[src]);
  return <canvas ref={ref} width={256} height={256} role="img" aria-label={name}
    style={{display:"inline-block",width:"1.45em",height:"1.45em",verticalAlign:"middle"}}/>;
}
