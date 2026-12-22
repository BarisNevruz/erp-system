"use client";

// Beyaz yaka / mavi yaka işaret kutuları. İkisi birlikte de işaretlenebilir.
type Props = {
  beyaz: boolean;
  mavi: boolean;
  onChange: (beyaz: boolean, mavi: boolean) => void;
  className?: string;
};

export default function YakaIsareti({ beyaz, mavi, onChange, className = "" }: Props) {
  return (
    <div
      className={`flex items-center gap-5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 ${className}`}
      data-tf-skip="1"
    >
      <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
        <input
          type="checkbox"
          className="h-5 w-5 accent-blue-600"
          checked={beyaz}
          onChange={(e) => onChange(e.target.checked, mavi)}
        />
        Beyaz yaka
      </label>
      <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
        <input
          type="checkbox"
          className="h-5 w-5 accent-blue-600"
          checked={mavi}
          onChange={(e) => onChange(beyaz, e.target.checked)}
        />
        Mavi yaka
      </label>
    </div>
  );
}
