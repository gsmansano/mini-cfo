import React from 'react';
import { TOKENS } from './tokens';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'danger' | 'outline' | 'softSuccess' | 'softNeutral' | 'dangerSolid';
  size?: 'sm' | 'compact' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  ...props
}) => {
  let variantClasses = '';
  if (variant === 'primary') variantClasses = TOKENS.colors.primary;
  else if (variant === 'danger') variantClasses = TOKENS.colors.danger;
  else if (variant === 'outline') variantClasses = TOKENS.colors.outline;
  else variantClasses = TOKENS.colors[variant];

  let sizeClasses = '';
  if (size === 'sm') sizeClasses = 'px-3 py-1.5 text-xs';
  else if (size === 'compact') sizeClasses = 'h-9 px-3 text-[13px]';
  else if (size === 'md') sizeClasses = 'px-4 py-2 text-sm';
  else if (size === 'lg') sizeClasses = 'px-6 py-3 text-base';

  const buttonClasses = `${variantClasses} ${sizeClasses} font-medium rounded-lg transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${fullWidth ? 'w-full' : ''} ${className}`;

  return (
    <button className={buttonClasses} {...props}>
      {children}
    </button>
  );
};
