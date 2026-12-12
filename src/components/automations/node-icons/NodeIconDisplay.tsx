import { getNodeIconConfig } from "./nodeIconMap";

/**
 * Renders the icon for a node — brand image if available, otherwise Lucide icon.
 * For agent nodes with a Carmen image URL, renders the image.
 */
export function NodeIconDisplay({
  stepType,
  actionType,
  size = 20,
  carmenImageUrl,
  className = "",
}: {
  stepType: string;
  actionType?: string | null;
  size?: number;
  carmenImageUrl?: string;
  className?: string;
}) {
  const config = getNodeIconConfig(stepType, actionType);
  const Icon = config.icon;

  // Agent with Carmen image
  if ((actionType === "agent" || stepType === "agent") && carmenImageUrl) {
    return (
      <img
        src={carmenImageUrl}
        alt="כרמן"
        width={size}
        height={size}
        className={`rounded-full object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // Brand icon
  if (config.BrandIcon) {
    const BrandIcon = config.BrandIcon;
    return <BrandIcon size={size} />;
  }

  // Lucide icon
  return (
    <Icon size={size} style={{ color: config.color }} className={className} />
  );
}
