import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { sfx } from '../lib/sfx';

export type ButtonVariant = 'primary' | 'light' | 'gray';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconOnly?: boolean;
  block?: boolean;
  silent?: boolean;
}

/** Przycisk „chunky”: gradient, połysk, twardy dolny cień, zjeżdża w dół po wciśnięciu. */
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconOnly,
  block,
  silent,
  className = '',
  children,
  onPointerDown,
  type = 'button',
  ...rest
}: Props) {
  const cls = [
    'btn',
    `btn--${variant}`,
    size !== 'md' && `btn--${size}`,
    iconOnly && 'btn--icon',
    block && 'btn--block',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={cls}
      onPointerDown={(e) => {
        if (!silent && !rest.disabled) sfx.play('pop');
        onPointerDown?.(e);
      }}
      {...rest}
    >
      {icon}
      {children != null && <span className="btn__label">{children}</span>}
    </button>
  );
}
