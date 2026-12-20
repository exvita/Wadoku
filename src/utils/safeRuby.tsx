import type { ReactNode } from 'react';

const ALLOWED_TAGS = new Set(['ruby', 'rt', 'rp', 'strong', 'b', 'u', 'em', 'i', 'br']);

/**
 * Safely converts limited inline formatting tags (<ruby>, <rt>, <strong>, <u>, <em>, <br>)
 * into real React nodes with zero raw HTML injection. Any unexpected tag is rendered as plain text.
 */
export function renderRubyText(input: unknown): ReactNode {
  if (input == null || input === '') return null;
  const text = typeof input === 'string' ? input : String(input);
  if (!text.includes('<')) return text;

  const tokenRegex = /<(\/?)([a-zA-Z]+)\s*\/?>/g;
  const root: ReactNode[] = [];
  const stack: Array<{ tag: string; children: ReactNode[] }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  const pushNode = (node: ReactNode) => {
    if (stack.length > 0) {
      stack[stack.length - 1].children.push(node);
    } else {
      root.push(node);
    }
  };

  const makeElement = (tag: string, children: ReactNode[], key: number): ReactNode => {
    switch (tag) {
      case 'ruby':
        return <ruby key={key}>{children}</ruby>;
      case 'rt':
        return <rt key={key}>{children}</rt>;
      case 'rp':
        return <rp key={key}>{children}</rp>;
      case 'strong':
      case 'b':
        return (
          <strong key={key} className="font-semibold text-[var(--ink)]">
            {children}
          </strong>
        );
      case 'u':
        return (
          <u key={key} className="underline decoration-2 underline-offset-4 decoration-[var(--accent)]">
            {children}
          </u>
        );
      case 'em':
      case 'i':
        return <em key={key}>{children}</em>;
      case 'br':
        return <br key={key} />;
      default:
        return children;
    }
  };

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushNode(text.slice(lastIndex, match.index));
    }

    const isClosing = match[1] === '/';
    const tag = match[2].toLowerCase();

    if (!ALLOWED_TAGS.has(tag)) {
      pushNode(match[0]);
    } else if (tag === 'br') {
      pushNode(<br key={`k-${keyCounter++}`} />);
    } else if (isClosing) {
      const idx = stack.map((entry) => entry.tag).lastIndexOf(tag);
      if (idx !== -1) {
        while (stack.length > idx) {
          const frame = stack.pop()!;
          pushNode(makeElement(frame.tag, frame.children, keyCounter++));
        }
      }
    } else {
      stack.push({ tag, children: [] });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    pushNode(text.slice(lastIndex));
  }

  while (stack.length > 0) {
    const frame = stack.pop()!;
    pushNode(makeElement(frame.tag, frame.children, keyCounter++));
  }

  return root;
}

/**
 * Strips inline ruby annotations and HTML tags for plain-text export / Canvas card drawing.
 */
export function stripRubyToPlainText(input: unknown, includeReadings = false): string {
  if (input == null || input === '') return '';
  let out = typeof input === 'string' ? input : String(input);
  if (includeReadings) {
    out = out.replace(/<ruby>([\s\S]*?)<rt>([\s\S]*?)<\/rt><\/ruby>/gi, '$1($2)');
  } else {
    out = out.replace(/<rt>[\s\S]*?<\/rt>/gi, '');
  }
  return out
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}
