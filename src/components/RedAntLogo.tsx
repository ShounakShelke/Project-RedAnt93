import React from 'react';

interface RedAntLogoProps {
  size?: number;
  className?: string;
}

export const RedAntLogo: React.FC<RedAntLogoProps> = ({ size = 22, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="32" cy="14" r="5.5" fill="#EF4444" />
    <ellipse cx="32" cy="29" rx="4.5" ry="7.5" fill="#EF4444" />
    <ellipse cx="32" cy="48" rx="7" ry="9.5" fill="#EF4444" />
    <path d="M29 9.5L21 3M35 9.5L43 3" stroke="#EF4444" strokeWidth="3.2" strokeLinecap="round" />
    <path
      d="M27.5 24L13 17M27 29.5L10 30M27.5 35L13 45"
      stroke="#EF4444"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M36.5 24L51 17M37 29.5L54 30M36.5 35L51 45"
      stroke="#EF4444"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);
