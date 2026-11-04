"use client";

import type { ButtonHTMLAttributes } from "react";

// Submit button that asks before firing — for destructive actions sitting
// right next to others, where a stray tap on a phone would delete data.
export function ConfirmButton({ message, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
        else onClick?.(e);
      }}
    />
  );
}
