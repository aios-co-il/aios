import { getFieldFontSizePx } from "@/components/signatures/signatureFieldTypes";
import type { SignaturePosition } from "@/components/signatures/SignatureFieldPlacer";
import type { SigningSession } from "./useSigningSession";

interface SignatureOverlayButtonProps {
  session: SigningSession;
  id: string;
  position: SignaturePosition;
  withStamp?: boolean;
  label?: string;
}

/** A signature box on the document: the drawn signature, or a button that opens the pad. */
export function SignatureOverlayButton({
  session,
  id,
  position,
  withStamp = false,
  label = "חתימה",
}: SignatureOverlayButtonProps) {
  const { stamp, fieldValues, guideFieldId, docContainerHeight } = session;
  const fontSize = getFieldFontSizePx(position, docContainerHeight);
  return (
    <button
      type="button"
      data-sig-fill={id}
      aria-label={`פתח ${label}`}
      onClick={() => session.openSignature(id)}
      className={`absolute border border-primary rounded bg-white/80 overflow-hidden z-10 focus-visible:ring-2 focus-visible:ring-primary ${
        guideFieldId === id ? "ring-2 ring-primary ring-offset-2 shadow-md" : ""
      }`}
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        width: `${position.width}%`,
        height: `${position.height}%`,
      }}
    >
      {withStamp && stamp.name && (
        <div
          className="absolute inset-0 grid content-center text-gray-500 opacity-70 px-1 leading-tight"
          aria-hidden="true"
        >
          <div className="font-bold truncate" style={{ fontSize }}>
            {stamp.name}
          </div>
          <div
            className="truncate"
            style={{ fontSize: Math.max(6, fontSize - 2) }}
          >
            ח.פ / ת.ז {stamp.companyId}
          </div>
        </div>
      )}
      {fieldValues[id] ? (
        <img
          src={fieldValues[id]}
          alt="החתימה שלך"
          className="relative w-full h-full object-fill"
        />
      ) : (
        <span
          className="relative text-primary font-medium leading-none"
          style={{ fontSize }}
        >
          {label}
        </span>
      )}
    </button>
  );
}
