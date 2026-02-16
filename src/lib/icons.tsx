import React from 'react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number;
}

export type LucideIcon = React.ComponentType<IconProps>;

const BaseIcon: React.FC<IconProps> = ({
  children,
  size = 24,
  strokeWidth = 2,
  className,
  ...props
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {children}
  </svg>
);

export const X: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </BaseIcon>
);

export const Search: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </BaseIcon>
);

export const Share2: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.7 10.7 6.6-3.4" />
    <path d="m8.7 13.3 6.6 3.4" />
  </BaseIcon>
);

export const Download: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 21h14" />
  </BaseIcon>
);

export const ExternalLink: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M14 3h7v7" />
    <path d="M10 14 21 3" />
    <path d="M21 14v7H3V3h7" />
  </BaseIcon>
);

export const ShieldCheck: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    <path d="m9 12 2 2 4-4" />
  </BaseIcon>
);

export const Menu: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M3 6h18" />
    <path d="M3 12h18" />
    <path d="M3 18h18" />
  </BaseIcon>
);

export const Sun: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.9 4.9 1.4 1.4" />
    <path d="m17.7 17.7 1.4 1.4" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m4.9 19.1 1.4-1.4" />
    <path d="m17.7 6.3 1.4-1.4" />
  </BaseIcon>
);

export const Moon: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />
  </BaseIcon>
);

export const TrendingUp: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="m3 17 6-6 4 4 8-8" />
    <path d="M14 7h7v7" />
  </BaseIcon>
);

export const Clock: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 3" />
  </BaseIcon>
);

export const ArrowDownNarrowWide: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M12 4v14" />
    <path d="m8 14 4 4 4-4" />
    <path d="M4 5h6" />
    <path d="M4 9h4" />
  </BaseIcon>
);

export const ChevronRight: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="m9 18 6-6-6-6" />
  </BaseIcon>
);

export const ChevronLeft: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="m15 18-6-6 6-6" />
  </BaseIcon>
);

export const Bookmark: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M6 3h12v18l-6-4-6 4V3Z" />
  </BaseIcon>
);

export const CheckCircle2: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12 2.5 2.5 4.5-4.5" />
  </BaseIcon>
);

export const MessageSquare: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M4 5h16v11H8l-4 4V5Z" />
  </BaseIcon>
);

export const BarChart2: LucideIcon = (props) => (
  <BaseIcon {...props}>
    <path d="M3 3v18h18" />
    <path d="M8 14v4" />
    <path d="M12 10v8" />
    <path d="M16 6v12" />
  </BaseIcon>
);
