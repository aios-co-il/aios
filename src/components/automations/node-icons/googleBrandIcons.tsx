/** Brand logos for Gmail and Google Sheets, Calendar and Forms. */

export function GmailIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M2 6C2 4.9 2.9 4 4 4H20C21.1 4 22 4.9 22 6V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V6Z"
        fill="white"
        stroke="#E0E0E0"
        strokeWidth="0.5"
      />
      <path d="M2 6L12 13L22 6" stroke="#EA4335" strokeWidth="2" fill="none" />
      <path d="M2 6V18L8 12L2 6Z" fill="#34A853" />
      <path d="M22 6V18L16 12L22 6Z" fill="#FBBC04" />
      <path d="M8 12L2 18H22L16 12L12 15L8 12Z" fill="#4285F4" />
    </svg>
  );
}

export function GoogleSheetsIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="3" y="2" width="14" height="18" rx="2" fill="#0F9D58" />
      <rect x="10" y="2" width="7" height="5" rx="0" fill="#0B8043" />
      <path d="M10 2L17 7H10V2Z" fill="#87CEAC" />
      <rect
        x="5"
        y="9"
        width="10"
        height="1.5"
        rx="0.5"
        fill="white"
        fillOpacity="0.8"
      />
      <rect
        x="5"
        y="12"
        width="10"
        height="1.5"
        rx="0.5"
        fill="white"
        fillOpacity="0.8"
      />
      <rect
        x="5"
        y="15"
        width="7"
        height="1.5"
        rx="0.5"
        fill="white"
        fillOpacity="0.8"
      />
      <rect x="8" y="9" width="0.5" height="9" fill="white" fillOpacity="0.4" />
    </svg>
  );
}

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
