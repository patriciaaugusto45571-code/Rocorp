import React from 'react';

interface ROCOrpLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ROCOrpLogo: React.FC<ROCOrpLogoProps> = ({ size = 'md', className = '' }) => {
  const heightClass = size === 'lg' ? 'h-14' : size === 'sm' ? 'h-7' : 'h-9';
  const textClass =
    size === 'lg'
      ? 'text-5xl tracking-[-0.04em]'
      : size === 'sm'
      ? 'text-xl tracking-[-0.03em]'
      : 'text-2xl tracking-[-0.03em]';
  const squareSize =
    size === 'lg' ? 'w-10 h-10 border-[7px]' : size === 'sm' ? 'w-4 h-4 border-[3px]' : 'w-5 h-5 border-[4px]';
  const innerHole = size === 'lg' ? 'w-3 h-3' : size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <div
      className={`inline-flex items-center font-display font-extrabold text-white select-none whitespace-nowrap shrink-0 ${heightClass} ${textClass} ${className}`}
      aria-label="ROCOrp"
    >
      <span>R</span>
      <span
        className={`relative inline-flex items-center justify-center mx-1 border-white bg-white -rotate-12 rounded-[3px] shrink-0 ${squareSize}`}
      >
        <span className={`bg-[#07090F] rounded-[1px] ${innerHole}`} />
      </span>
      <span>CORP</span>
    </div>
  );
};
