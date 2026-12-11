"use client";
import * as Primitive from "@radix-ui/react-slider";

export function Slider({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (value: number) => void;
}) {
  return <Primitive.Root className="slider" min={min} max={max} value={[value]} onValueChange={([next]) => onChange(next)}>
    <Primitive.Track className="slider-track"><Primitive.Range className="slider-range" /></Primitive.Track>
    <Primitive.Thumb className="slider-thumb" aria-label={label} />
  </Primitive.Root>;
}
