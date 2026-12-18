/** The signature document viewer's props. */
import type { PointerEvent, ReactNode } from "react";
import type { SignatureMediaKind } from "../signatureDocumentMedia";

export interface SignatureDocumentViewerProps {
  fileUrl: string | null;
  mediaKind?: SignatureMediaKind | null;
  /** Prefer PDF rendering even when URL has no .pdf suffix (e.g. signed URLs). */
  forcePdf?: boolean;
  /** 1-based page index for PDFs. */
  page?: number;
  loading?: boolean;
  error?: string | null;
  className?: string;
  onHeightChange?: (height: number) => void;
  onNumPagesChange?: (numPages: number) => void;
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: PointerEvent<HTMLDivElement>) => void;
  children?: ReactNode;
}
