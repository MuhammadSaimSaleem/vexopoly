import { Pencil } from "lucide-react";

export const ChestIcon = () => (
  <svg viewBox="0 0 48 40" className="h-7 w-8 sm:h-10 sm:w-12 drop-shadow-[0_3px_6px_rgba(0,0,0,0.5)]">
    <defs>
      <linearGradient id="chest-lid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffb347" />
        <stop offset="1" stopColor="#e8780f" />
      </linearGradient>
      <linearGradient id="chest-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f08a1c" />
        <stop offset="1" stopColor="#b85a08" />
      </linearGradient>
    </defs>
    <path d="M4 16 Q4 4 24 4 Q44 4 44 16 Z" fill="url(#chest-lid)" />
    <rect x="4" y="16" width="40" height="20" rx="3" fill="url(#chest-body)" />
    <rect x="4" y="14" width="40" height="4" fill="#ffd27a" opacity="0.9" />
    <rect x="19" y="14" width="10" height="12" rx="2" fill="#7a3d05" />
    <circle cx="24" cy="19" r="2" fill="#ffd27a" />
    <rect x="23.2" y="19" width="1.6" height="4" fill="#ffd27a" />
  </svg>
);

export const QuestionIcon = () => (
  <span
    className="bg-linear-to-b from-pink-200 to-pink-500 bg-clip-text text-3xl sm:text-5xl font-black leading-none text-transparent drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]"
    style={{ transform: "rotate(8deg)" }}
  >
    ?
  </span>
);

export const PlugIcon = () => (
  <svg xmlns="http://w3.org" viewBox="0 0 100 100" width="28px" height="28" fill="white" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="-rotate-30">
    <path d="M25 84 C25 76, 36 74, 50 74 C64 74, 75 76, 75 84 C75 89, 64 90, 50 90 C36 90, 25 89, 25 84 Z" />
    <path d="M40 74 L42 62 L58 62 L60 74" />
    <path d="M34 62 C28 45, 34 16, 50 14 C66 16, 72 45, 66 62 Z" />
  </svg>
);

export const TaxIcon = () => (
  <div className="relative">
    <div className="flex h-6 w-9 items-center justify-center rounded bg-slate-400/80 text-[10px] sm:text-sm font-black text-slate-800">
      <span className="flex gap-1 items-center">
        <p>$</p>
        <p className="text-3xl">=</p>
      </span>
    </div>
    <Pencil className="absolute -bottom-1 -right-1 size-5 text-black/40 -rotate-6 fill-gray-200" />
  </div>
);

import type { SVGProps } from "react";

export const AirportIcon = ({ className, ...props }: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      xmlnsXlink="http://www.w3.org/1999/xlink"
      width="1em"
      height="1em"
      viewBox="0 0 34 30"
      className={className}
      {...props}
    >
      <defs>
        <filter
          id="airplane_svg__a"
          width="11.875"
          height="30"
          x="616.47"
          y="447"
          filterUnits="userSpaceOnUse"
        >
          <feImage
            xlinkHref="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iMTEuODc1IiBoZWlnaHQ9IjMwIiB2aWV3Qm94PSIwIDAgMTEuODc1IDMwIj4KICA8ZGVmcz4KICAgIDxzdHlsZT4KICAgICAgLmNscy0xIHsKICAgICAgICBmaWxsOiB1cmwoI2xpbmVhci1ncmFkaWVudCk7CiAgICAgIH0KICAgIDwvc3R5bGU+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9ImxpbmVhci1ncmFkaWVudCIgeDE9IjUuOTM4IiB5MT0iMzAiIHgyPSI1LjkzOCIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgogICAgICA8c3RvcCBvZmZzZXQ9IjAiIHN0b3Atb3BhY2l0eT0iMCIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjAuNSIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjEiIHN0b3Atb3BhY2l0eT0iMCIvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICA8L2RlZnM+CiAgPHJlY3QgY2xhc3M9ImNscy0xIiB3aWR0aD0iMTEuODc1IiBoZWlnaHQ9IjMwIi8+Cjwvc3ZnPgo="
            width="11.875"
            height="30"
            x="616.469"
            y="447"
            preserveAspectRatio="none"
            result="image"
          />
          <feComposite in2="SourceGraphic" operator="in" result="composite" />
          <feBlend in2="SourceGraphic" mode="overlay" result="blend" />
        </filter>
        <filter
          id="airplane_svg__c"
          width="34"
          height="14.062"
          x="604"
          y="454.97"
          filterUnits="userSpaceOnUse"
        >
          <feImage
            xlinkHref="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iMzQiIGhlaWdodD0iMTQuMDYyIiB2aWV3Qm94PSIwIDAgMzQgMTQuMDYyIj4KICA8ZGVmcz4KICAgIDxzdHlsZT4KICAgICAgLmNscy0xIHsKICAgICAgICBmaWxsOiB1cmwoI2xpbmVhci1ncmFkaWVudCk7CiAgICAgIH0KICAgIDwvc3R5bGU+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9ImxpbmVhci1ncmFkaWVudCIgeTE9IjcuMDMxIiB4Mj0iMzQiIHkyPSI3LjAzMSIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgogICAgICA8c3RvcCBvZmZzZXQ9IjAiIHN0b3Atb3BhY2l0eT0iMCIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjEiLz4KICAgIDwvbGluZWFyR3JhZGllbnQ+CiAgPC9kZWZzPgogIDxyZWN0IGNsYXNzPSJjbHMtMSIgd2lkdGg9IjM0IiBoZWlnaHQ9IjE0LjA2MiIvPgo8L3N2Zz4K"
            width="34"
            height="14.062"
            x="604"
            y="454.969"
            preserveAspectRatio="none"
            result="image"
          />
          <feComposite in2="SourceGraphic" operator="in" result="composite" />
          <feBlend in2="SourceGraphic" mode="overlay" result="blend" />
        </filter>
      </defs>
      <path
        d="m625.352 460.742 2.973-12.863a.7.7 0 0 0-.684-.879h-3.412a.71.71 0 0 0-.6.334l-1.848 3.416h-2.9a.707.707 0 0 0-.708.7v2.35a.707.707 0 0 0 .708.7h.88l-3.286 6.219m0 2.562 3.286 6.219h-.88a.707.707 0 0 0-.708.7v2.344a.707.707 0 0 0 .708.7h2.9l1.848 3.416a.72.72 0 0 0 .6.334h3.412a.7.7 0 0 0 .684-.879l-2.973-12.863"
        transform="translate(-604 -447)"
        style={{
          fill: "rgb(193, 203, 205)",
          filter: 'url("#airplane_svg__a")',
          fillRule: "evenodd",
        }}
      />
      <path
        d="M626.36 458.742a45 45 0 0 1 5.306.457l2.35-3.89a.71.71 0 0 1 .608-.34h2.514a.7.7 0 0 1 .691.844l-.974 4.851a1.352 1.352 0 0 1 0 2.672l.98 4.851a.705.705 0 0 1-.7.844h-2.514a.71.71 0 0 1-.608-.34l-2.35-3.89a45 45 0 0 1-5.306.457l-8.884.023h-7.337c-3.388 0-6.139-1.47-6.139-3.281s2.751-3.281 6.139-3.281h7.337Z"
        transform="translate(-604 -447)"
        style={{
          fillRule: "evenodd",
          fill: "rgb(221, 231, 234)",
          filter: 'url("#airplane_svg__c")',
        }}
      />
    </svg>
  );
};