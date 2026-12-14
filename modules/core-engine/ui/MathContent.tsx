import katex from 'katex';
import { Fragment, useMemo } from 'react';

interface MathContentProps {
  text: string;
  className?: string;
}

type Segment =
  | { kind: 'text'; content: string }
  | { kind: 'inline'; content: string }
  | { kind: 'display'; content: string };

function tokenizeMath(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: 'text',
        content: input.slice(lastIndex, match.index),
      });
    }
    if (match[1] !== undefined) {
      segments.push({ kind: 'display', content: match[1].trim() });
    } else if (match[2] !== undefined) {
      segments.push({ kind: 'inline', content: match[2].trim() });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', content: input.slice(lastIndex) });
  }
  return segments;
}

export function MathContent({ text, className = '' }: MathContentProps) {
  const segments = useMemo(() => tokenizeMath(text || ''), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'text') {
          return (
            <span key={idx} className="whitespace-pre-line">
              {seg.content}
            </span>
          );
        }

        if (seg.kind === 'display') {
          const html = katex.renderToString(seg.content, {
            displayMode: true,
            throwOnError: false,
            strict: false,
          });
          return (
            <span
              key={idx}
              className="my-2 block overflow-x-auto rounded-xl border border-[#14181F]/12 bg-[#FFFDF8] px-3.5 py-2 text-[#14181F]"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const html = katex.renderToString(seg.content, {
          displayMode: false,
          throwOnError: false,
          strict: false,
        });
        return (
          <Fragment key={idx}>
            <span
              className="inline-block align-middle"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </Fragment>
        );
      })}
    </span>
  );
}
