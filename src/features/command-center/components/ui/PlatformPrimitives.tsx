"use client";

import React from "react";

export interface PlatformButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
}

export const PlatformButton: React.FC<PlatformButtonProps> = ({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}) => {
  const sizeClass =
    size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm";

  const variantClass =
    variant === "primary"
      ? "border border-accent/40 bg-accent font-semibold text-white hover:bg-accent/90    "
      : variant === "danger"
        ? "bg-red-600 font-semibold text-white hover:bg-red-700"
        : variant === "ghost"
          ? "text-muted hover:bg-bg hover:text-text   "
          : "border border-border bg-surface font-medium text-text hover:border-accent/40 hover:bg-surface-2    ";

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizeClass} ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
};

export interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({ children, className = "" }) => (
  <div className={`border-border bg-surface rounded-xl border ${className}`}>
    {children}
  </div>
);

export interface SectionHeadingProps {
  title: string;
  subtitle?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({ title, subtitle }) => (
  <div className="space-y-1">
    <h1 className="text-text text-2xl font-bold tracking-tight">{title}</h1>
    {subtitle && <p className="text-muted text-sm">{subtitle}</p>}
  </div>
);
