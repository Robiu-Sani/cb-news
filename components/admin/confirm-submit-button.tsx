"use client";

export function ConfirmSubmitButton({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <button
      className={className}
      type="submit"
      onClick={(event) => {
        if (!window.confirm(`Delete this ${label === "Delete" ? "news story" : "item"}?`)) {
          event.preventDefault();
        }
      }}
    >
      {label}
    </button>
  );
}
