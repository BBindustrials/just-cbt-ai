import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = '',
}) => {
  const ensureString = (value: unknown): string => {
    if (typeof value === 'string') {
      return value;
    }
    if (value === null || value === undefined) {
      return '';
    }
    if (typeof value === 'object') {
      try {
        return JSON.stringify(value, null, 2);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };

  const normalizeFraction = (text: string): string => {
    let result = text;
    result = result.replace(
      /\\frac\s*\{([^{}]*)\}\s*,\s*\{([^{}]*)\}/g,
      '\\frac{$1}{$2}'
    );
    result = result.replace(
      /(?<!\\)\bfrac\s*\{([^{}]*)\}\s*,\s*\{([^{}]*)\}/g,
      '\\frac{$1}{$2}'
    );
    // Remove extra backslashes
    result = result.replace(/\\\\/g, '\\');
    return result;
  };

  const readBraceGroup = (
    text: string,
    start: number
  ): { content: string; end: number } | null => {
    if (text[start] !== '{') {
      return null;
    }
    let depth = 0;
    for (let i = start; i < text.length; i++) {
      const char = text[i];
      if (char === '{') {
        depth++;
      } else if (char === '}') {
        depth--;
        if (depth === 0) {
          return {
            content: text.slice(start + 1, i),
            end: i + 1,
          };
        }
      }
    }
    return null;
  };

  const isInsideMath = (
    text: string,
    position: number
  ): boolean => {
    let insideDollarMath = false;
    let insideDisplayDollarMath = false;
    let insideParenMath = false;
    let insideBracketMath = false;

    for (let i = 0; i < position; i++) {
      if (text[i] === '$' && text[i + 1] === '$') {
        insideDisplayDollarMath = !insideDisplayDollarMath;
        i++;
        continue;
      }
      if (text[i] === '$' && !insideDisplayDollarMath) {
        insideDollarMath = !insideDollarMath;
        continue;
      }
      if (text[i] === '\\' && text[i + 1] === '(') {
        insideParenMath = true;
        i++;
        continue;
      }
      if (text[i] === '\\' && text[i + 1] === ')' && insideParenMath) {
        insideParenMath = false;
        i++;
        continue;
      }
      if (text[i] === '\\' && text[i + 1] === '[') {
        insideBracketMath = true;
        i++;
        continue;
      }
      if (text[i] === '\\' && text[i + 1] === ']' && insideBracketMath) {
        insideBracketMath = false;
        i++;
        continue;
      }
    }

    return (
      insideDollarMath ||
      insideDisplayDollarMath ||
      insideParenMath ||
      insideBracketMath
    );
  };

  const fixMathFractions = (text: string): string => {
    let result = text;

    // Handle the specific case of \frac{\sqrt{...}}, {...}
    result = result.replace(
      /\\frac\{\\sqrt\{([^}]*)\}\},\s*\{([^}]*)\}/g,
      '\\frac{\\sqrt{$1}}{$2}'
    );

    // Remove extra backslashes that cause issues
    result = result.replace(/\\\\/g, '\\');

    return result;
  };

  const wrapStandaloneFractions = (text: string): string => {
    let result = '';
    let cursor = 0;

    while (cursor < text.length) {
      const slashFracIndex = text.indexOf('\\frac', cursor);
      const plainFracMatch = text.slice(cursor).match(/(?<![A-Za-z\\])frac\b/);
      const plainFracIndex = plainFracMatch
        ? cursor + plainFracMatch.index!
        : -1;

      let index = -1;
      let commandLength = 0;

      if (slashFracIndex !== -1 && plainFracIndex !== -1) {
        if (slashFracIndex < plainFracIndex) {
          index = slashFracIndex;
          commandLength = 5;
        } else {
          index = plainFracIndex;
          commandLength = 4;
        }
      } else if (slashFracIndex !== -1) {
        index = slashFracIndex;
        commandLength = 5;
      } else if (plainFracIndex !== -1) {
        index = plainFracIndex;
        commandLength = 4;
      }

      if (index === -1) {
        result += text.slice(cursor);
        break;
      }

      result += text.slice(cursor, index);

      if (isInsideMath(text, index)) {
        const command = text.slice(index, index + commandLength);
        let current = index + commandLength;

        while (current < text.length && /\s/.test(text[current])) {
          current++;
        }

        if (text[current] === '{') {
          const numerator = readBraceGroup(text, current);
          if (numerator) {
            current = numerator.end;
            while (current < text.length && /\s/.test(text[current])) {
              current++;
            }
            if (text[current] === ',') {
              current++;
              while (current < text.length && /\s/.test(text[current])) {
                current++;
              }
            }
            if (text[current] === '{') {
              const denominator = readBraceGroup(text, current);
              if (denominator) {
                const normalizedFraction = `\\frac{${normalizeFraction(
                  numerator.content
                )}}{${normalizeFraction(denominator.content)}}`;
                result += normalizedFraction;
                cursor = denominator.end;
                continue;
              }
            }
          }
        }

        result += command;
        cursor = index + commandLength;
        continue;
      }

      const command = text.slice(index, index + commandLength);
      let current = index + commandLength;

      while (current < text.length && /\s/.test(text[current])) {
        current++;
      }

      if (text[current] !== '{') {
        result += command;
        cursor = index + commandLength;
        continue;
      }

      const numerator = readBraceGroup(text, current);
      if (!numerator) {
        result += command;
        cursor = index + commandLength;
        continue;
      }

      current = numerator.end;

      while (current < text.length && /\s/.test(text[current])) {
        current++;
      }

      if (text[current] === ',') {
        current++;
        while (current < text.length && /\s/.test(text[current])) {
          current++;
        }
      }

      if (text[current] !== '{') {
        result += command;
        cursor = index + commandLength;
        continue;
      }

      const denominator = readBraceGroup(text, current);
      if (!denominator) {
        result += command;
        cursor = index + commandLength;
        continue;
      }

      const normalizedFraction = `\\frac{${normalizeFraction(
        numerator.content
      )}}{${normalizeFraction(denominator.content)}}`;
      result += `$${normalizedFraction}$`;
      cursor = denominator.end;
    }

    return result;
  };

  const normalizeNewlines = (text: string): string => {
    return text.replace(/\\n/g, '\n');
  };

  // Commands that should KEEP their leading backslash.
  // Anything not in this list gets its backslash stripped, so
  // words like "Hello\world" become "Helloworld" but "\circ"
  // stays as "\circ".
  const LATEX_COMMANDS = new Set([
    // Fractions & roots
    'frac', 'sqrt', 'dfrac', 'tfrac', 'binom', 'choose', 'over', 'atop',
    // Trig
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
    'sinh', 'cosh', 'tanh',
    // Greek (lowercase)
    'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta',
    'eta', 'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu',
    'xi', 'omicron', 'pi', 'varpi', 'rho', 'varrho', 'sigma', 'varsigma',
    'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega',
    // Greek (uppercase)
    'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon',
    'Phi', 'Psi', 'Omega',
    // Operators & symbols
    'infty', 'partial', 'nabla', 'forall', 'exists', 'nexists', 'emptyset',
    'varnothing', 'pm', 'mp', 'times', 'div', 'ast', 'star', 'bullet',
    'circ', 'degree', 'angle', 'triangle', 'square', 'circle',
    'leq', 'le', 'geq', 'ge', 'neq', 'ne', 'approx', 'equiv', 'sim', 'cong',
    'propto', 'subset', 'supset', 'subseteq', 'supseteq', 'in', 'notin',
    'cup', 'cap', 'setminus', 'parallel', 'perp',
    'rightarrow', 'leftarrow', 'leftrightarrow', 'to', 'gets',
    'Rightarrow', 'Leftarrow', 'Leftrightarrow', 'implies', 'iff', 'mapsto',
    'int', 'iint', 'iiint', 'oint', 'sum', 'prod', 'coprod',
    'lim', 'limsup', 'liminf', 'log', 'ln', 'lg', 'exp',
    'because', 'therefore',
    // Delimiters & formatting
    'left', 'right', 'big', 'Big', 'bigg', 'Bigg',
    'langle', 'rangle', 'lfloor', 'rfloor', 'lceil', 'rceil',
    'begin', 'end', 'text', 'textrm', 'textbf', 'textit', 'mathrm',
    'mathbf', 'mathit', 'mathcal', 'mathbb', 'mathfrak', 'mathsf',
    'displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle',
    // Spacing
    'quad', 'qquad', 'space', 'hspace', 'vspace', 'thinspace',
    // Accents
    'vec', 'hat', 'widehat', 'bar', 'overline', 'underline', 'tilde',
    'widetilde', 'dot', 'ddot', 'acute', 'grave', 'check', 'breve',
    // Dots
    'cdot', 'cdots', 'ldots', 'dots', 'vdots', 'ddots',
    // Misc
    'deg', 'celsius', 'ell', 'hbar', 'Re', 'Im', 'aleph', 'wp',
  ]);

  const preprocessContent = (text: string): string => {
    let processed = text;
    processed = normalizeNewlines(processed);
    processed = fixMathFractions(processed);
    processed = wrapStandaloneFractions(processed);

    // Remove extra backslashes
    processed = processed.replace(/\\\\/g, '\\');

    // Remove backslashes before spaces
    processed = processed.replace(/\\ /g, ' ');

    // Normalize \frac{...}{...} spacing
    processed = processed.replace(
      /\\frac\{([^}]*)\}\s*\{([^}]*)\}/g,
      '\\frac{$1}{$2}'
    );

    // Strip backslashes from non-LaTeX words but keep them for known commands
    processed = processed.replace(/\\([a-zA-Z]+)/g, (full, word) => {
      if (LATEX_COMMANDS.has(word)) {
        return full; // keep "\word"
      }
      return word; // drop the backslash
    });

    return processed;
  };

  const safeContent = ensureString(content);
  const processedContent = useMemo(
    () => preprocessContent(safeContent),
    [safeContent]
  );

  return (
    <div className={`markdown-renderer ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-2xl font-bold my-4">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-xl font-bold my-3">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-lg font-semibold my-2">{children}</h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-base font-semibold my-2">{children}</h4>
          ),
          h5: ({ children }) => (
            <h5 className="text-sm font-semibold my-2">{children}</h5>
          ),
          h6: ({ children }) => (
            <h6 className="text-xs font-semibold my-2">{children}</h6>
          ),
          p: ({ children }) => (
            <p className="my-2 leading-relaxed whitespace-pre-wrap">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-6 my-2">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-6 my-2">{children}</ol>
          ),
          li: ({ children }) => <li className="my-1">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-bold">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          code: ({ children }) => (
            <code className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="bg-gray-100 p-3 rounded-md overflow-x-auto my-2 whitespace-pre-wrap">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-blue-500 pl-4 my-2 text-gray-700 bg-gray-50 py-2 rounded-r">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-4">
              <table className="min-w-full border border-gray-300">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-gray-300 px-4 py-2 bg-gray-50 font-bold text-left">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-gray-300 px-4 py-2">{children}</td>
          ),
          hr: () => <hr className="my-4 border-gray-300" />,
          a: ({ href, children }) => (
            <a
              href={href}
              className="text-blue-600 hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
          img: ({ src, alt }) => (
            <img src={src} alt={alt || ''} className="max-w-full h-auto my-2" />
          ),
          br: () => <br />,
        }}
      >
        {processedContent}
      </ReactMarkdown>

      <style>{`
        .markdown-renderer {
          font-family: 'Times New Roman', Times, serif;
          line-height: 1.6;
          color: #1a2332;
          font-size: 16px;
          width: 100%;
          max-width: 100%;
          overflow-wrap: break-word;
        }

        .markdown-renderer .katex-display {
          margin: 0.5rem 0;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 0.5rem 0;
        }

        .markdown-renderer .katex {
          font-size: 1.05em;
        }

        .markdown-renderer code {
          font-family: 'Courier New', monospace;
        }

        .markdown-renderer blockquote {
          border-left: 4px solid #0284c7;
          padding-left: 1rem;
          margin: 1rem 0;
          color: #475569;
          background: #f8fafc;
          padding: 0.5rem 1rem;
          border-radius: 0 8px 8px 0;
        }

        .markdown-renderer table {
          border-collapse: collapse;
          width: 100%;
        }

        .markdown-renderer th,
        .markdown-renderer td {
          padding: 8px 12px;
          border: 1px solid #d1d5db;
        }

        .markdown-renderer th {
          background: #f3f4f6;
          font-weight: 600;
        }

        .markdown-renderer ul,
        .markdown-renderer ol {
          margin: 0.5rem 0;
        }

        .markdown-renderer li {
          margin: 0.25rem 0;
        }

        .markdown-renderer hr {
          border: none;
          border-top: 1px solid #e5e7eb;
          margin: 1.5rem 0;
        }

        .markdown-renderer .whitespace-pre-wrap {
          white-space: pre-wrap;
        }
      `}</style>
    </div>
  );
};