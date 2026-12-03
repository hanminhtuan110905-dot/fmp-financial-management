"use client";

import { useEffect, useId, useRef, useState } from "react";

type Detail = { label: string; value: string };

export function ConfirmDialog({
  open,
  title,
  description,
  details = [],
  confirmLabel,
  reasonLabel,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  details?: Detail[];
  confirmLabel: string;
  reasonLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [reason, setReason] = useState("");
  const cancel = () => {
    setReason("");
    onCancel();
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="fmp-confirm"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) cancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) cancel();
      }}
    >
      <div className="fmp-confirm-content">
        <span className="fmp-confirm-mark" aria-hidden="true">
          !
        </span>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        {details.length > 0 && (
          <dl className="fmp-confirm-details">
            {details.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {reasonLabel && (
          <label className="fmp-confirm-reason">
            {reasonLabel}
            <textarea
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              required
              rows={3}
            />
          </label>
        )}
        <div className="fmp-confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={cancel}
          >
            Hủy
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || Boolean(reasonLabel && !reason.trim())}
            onClick={() => {
              onConfirm(reason.trim());
              setReason("");
            }}
          >
            {busy ? "Đang xử lý…" : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
