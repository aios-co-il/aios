/** Brand logos for chat apps, Facebook, Instagram, Stripe and Carmen. */

export function WhatsAppIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.413A9.953 9.953 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"
        fill="#25D366"
      />
      <path
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"
        fill="white"
      />
    </svg>
  );
}

export function TelegramIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" r="10" fill="#2CA5E0" />
      <path
        d="M17.707 7.293l-2.828 9.9c-.2.7-.8.9-1.3.5l-3-2.3-1.4 1.4c-.2.2-.4.3-.7.3l.3-3.4 6.5-5.9c.3-.3-.1-.4-.4-.2l-8 5-3-1c-.7-.2-.7-.7.1-1l11.7-4.5c.6-.2 1.1.1.9.9z"
        fill="white"
      />
    </svg>
  );
}

export function FacebookIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" r="10" fill="#1877F2" />
      <path
        d="M15.5 8H13.5C13.2 8 13 8.2 13 8.5V10H15.5L15.2 12.5H13V19H10.5V12.5H9V10H10.5V8.5C10.5 6.6 11.6 5.5 13.5 5.5H15.5V8Z"
        fill="white"
      />
    </svg>
  );
}

export function InstagramIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="ig-grad" cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#fdf497" />
          <stop offset="5%" stopColor="#fdf497" />
          <stop offset="45%" stopColor="#fd5949" />
          <stop offset="60%" stopColor="#d6249f" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5" fill="url(#ig-grad)" />
      <rect
        x="7"
        y="7"
        width="10"
        height="10"
        rx="3"
        stroke="white"
        strokeWidth="1.5"
        fill="none"
      />
      <circle
        cx="12"
        cy="12"
        r="2.5"
        stroke="white"
        strokeWidth="1.5"
        fill="none"
      />
      <circle cx="16.5" cy="7.5" r="1" fill="white" />
    </svg>
  );
}

export function StripeIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#635BFF" />
      <path
        d="M11.5 9.5C11.5 8.7 12.1 8.3 13 8.3C14.2 8.3 15.5 8.8 16.5 9.5V6.8C15.4 6.3 14.2 6 13 6C10.5 6 8.8 7.3 8.8 9.7C8.8 13.5 14 12.9 14 14.6C14 15.5 13.3 15.9 12.3 15.9C11 15.9 9.5 15.3 8.5 14.5V17.2C9.6 17.7 10.9 18 12.3 18C14.9 18 16.7 16.8 16.7 14.3C16.7 10.3 11.5 11 11.5 9.5Z"
        fill="white"
      />
    </svg>
  );
}

export function CarmenIcon({
  size = 20,
  src,
}: {
  size?: number;
  src?: string;
}) {
  const defaultSrc =
    "https://d2xsxph8kpxj0f.cloudfront.net/310419663030948028/XGJWpzb5zh76ZdoV37Q3K8/carmen-icon-CyF3DNNJ8Z9Uhfz7EpYJcQ.webp";
  return (
    <img
      src={src || defaultSrc}
      alt="כרמן"
      width={size}
      height={size}
      className="rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
}
