import React from 'react';
import { formatRichTextHtml } from '../utils/mediaAndSanitize';

interface RichTextContentProps {
  text: string;
  paragraphPerLine?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const RichTextContent: React.FC<RichTextContentProps> = ({
  text,
  paragraphPerLine = false,
  className = '',
  style,
}) => {
  const html = formatRichTextHtml(text, { paragraphPerLine });
  if (!html) return null;

  return (
    <div
      className={`cms-rt [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${className}`}
      style={style}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
