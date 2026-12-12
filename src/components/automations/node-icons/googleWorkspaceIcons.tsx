// Google Calendar and Forms brand icons for automation nodes.

export function GoogleCalendarIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="2"
        y="4"
        width="20"
        height="18"
        rx="2"
        fill="white"
        stroke="#E0E0E0"
        strokeWidth="0.5"
      />
      <rect x="2" y="4" width="20" height="5" rx="2" fill="#4285F4" />
      <rect x="2" y="7" width="20" height="2" fill="#4285F4" />
      <rect x="7" y="2" width="2" height="4" rx="1" fill="#4285F4" />
      <rect x="15" y="2" width="2" height="4" rx="1" fill="#4285F4" />
      <text
        x="12"
        y="18"
        textAnchor="middle"
        fontSize="8"
        fontWeight="bold"
        fill="#EA4335"
      >
        {new Date().getDate()}
      </text>
    </svg>
  );
}

export function GoogleFormsIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="4" y="2" width="12" height="18" rx="2" fill="#673AB7" />
      <rect x="11" y="2" width="5" height="4" rx="0" fill="#512DA8" />
      <path d="M11 2L16 6H11V2Z" fill="#9C6FD6" />
      <rect
        x="6"
        y="9"
        width="8"
        height="1"
        rx="0.5"
        fill="white"
        fillOpacity="0.8"
      />
      <rect
        x="6"
        y="12"
        width="8"
        height="1"
        rx="0.5"
        fill="white"
        fillOpacity="0.8"
      />
      <rect
        x="6"
        y="15"
        width="5"
        height="1"
        rx="0.5"
        fill="white"
        fillOpacity="0.8"
      />
      <circle cx="6.5" cy="9.5" r="0.5" fill="white" />
      <circle cx="6.5" cy="12.5" r="0.5" fill="white" />
      <circle cx="6.5" cy="15.5" r="0.5" fill="white" />
    </svg>
  );
}
