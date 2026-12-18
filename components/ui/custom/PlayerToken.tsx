import React from "react";


/** Round, googly-eyed player token. Size it with className (e.g. "size-8"). */
export default function PlayerToken({
  color,
  className = "size-8",
}: {
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={`block rounded-full shadow-md ${className}`}
      aria-hidden
    >
      <circle cx="20" cy="20" r="20" fill={color} />
      <circle cx="20" cy="20" r="19.25" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="1.5" />
      {/* eyes */}
      <ellipse cx="14.5" cy="17" rx="4.6" ry="5.6" fill="#fff" />
      <ellipse cx="25.5" cy="17" rx="4.6" ry="5.6" fill="#fff" />
      {/* pupils */}
      <circle cx="15.4" cy="18.6" r="2.4" fill="#111" />
      <circle cx="26.4" cy="18.6" r="2.4" fill="#111" />
    </svg>
  );
}