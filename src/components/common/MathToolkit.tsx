import React, { useState } from 'react';
import './MathToolkit.css';

interface MathToolkitProps {
  onInsertSymbol: (symbol: string) => void;
  onInsertLatex: (latex: string) => void;
}

const MATH_SYMBOLS = {
  'Basic': [
    { symbol: '+', latex: '+', label: 'Plus' },
    { symbol: '-', latex: '-', label: 'Minus' },
    { symbol: '×', latex: '\\times', label: 'Multiplication' },
    { symbol: '÷', latex: '\\div', label: 'Division' },
    { symbol: '=', latex: '=', label: 'Equals' },
    { symbol: '≠', latex: '\\neq', label: 'Not Equal' },
    { symbol: '±', latex: '\\pm', label: 'Plus/Minus' },
  ],
  'Powers': [
    { symbol: 'x²', latex: '^2', label: 'Squared' },
    { symbol: 'x³', latex: '^3', label: 'Cubed' },
    { symbol: 'xⁿ', latex: '^{n}', label: 'Power n' },
    { symbol: '√', latex: '\\sqrt{}', label: 'Square Root' },
    { symbol: '∛', latex: '\\sqrt[3]{}', label: 'Cube Root' },
  ],
  'Fractions': [
    { symbol: '½', latex: '\\frac{1}{2}', label: 'One Half' },
    { symbol: '¼', latex: '\\frac{1}{4}', label: 'One Quarter' },
    { symbol: '¾', latex: '\\frac{3}{4}', label: 'Three Quarters' },
    { symbol: '⅓', latex: '\\frac{1}{3}', label: 'One Third' },
    { symbol: '⅔', latex: '\\frac{2}{3}', label: 'Two Thirds' },
  ],
  'Greek': [
    { symbol: 'α', latex: '\\alpha', label: 'Alpha' },
    { symbol: 'β', latex: '\\beta', label: 'Beta' },
    { symbol: 'γ', latex: '\\gamma', label: 'Gamma' },
    { symbol: 'δ', latex: '\\delta', label: 'Delta' },
    { symbol: 'π', latex: '\\pi', label: 'Pi' },
    { symbol: 'θ', latex: '\\theta', label: 'Theta' },
  ],
  'Calculus': [
    { symbol: '∫', latex: '\\int', label: 'Integral' },
    { symbol: '∂', latex: '\\partial', label: 'Partial Derivative' },
    { symbol: '∇', latex: '\\nabla', label: 'Nabla' },
    { symbol: '∑', latex: '\\sum', label: 'Summation' },
    { symbol: '∏', latex: '\\prod', label: 'Product' },
    { symbol: '∞', latex: '\\infty', label: 'Infinity' },
  ],
  'Set Theory': [
    { symbol: '∈', latex: '\\in', label: 'Element Of' },
    { symbol: '∉', latex: '\\notin', label: 'Not Element Of' },
    { symbol: '⊂', latex: '\\subset', label: 'Subset' },
    { symbol: '⊆', latex: '\\subseteq', label: 'Subset or Equal' },
    { symbol: '∪', latex: '\\cup', label: 'Union' },
    { symbol: '∩', latex: '\\cap', label: 'Intersection' },
  ],
  'Arrows': [
    { symbol: '→', latex: '\\rightarrow', label: 'Right Arrow' },
    { symbol: '←', latex: '\\leftarrow', label: 'Left Arrow' },
    { symbol: '⇔', latex: '\\Leftrightarrow', label: 'If and Only If' },
    { symbol: '⇒', latex: '\\Rightarrow', label: 'Implies' },
    { symbol: '∀', latex: '\\forall', label: 'For All' },
    { symbol: '∃', latex: '\\exists', label: 'There Exists' },
  ],
};

export const MathToolkit: React.FC<MathToolkitProps> = ({ onInsertSymbol, onInsertLatex }) => {
  const [activeCategory, setActiveCategory] = useState('Basic');
  const [recentSymbols, setRecentSymbols] = useState<string[]>([]);

  const handleSymbolClick = (symbol: string, latex: string) => {
    onInsertLatex(latex);
    setRecentSymbols(prev => [symbol, ...prev.filter(s => s !== symbol)].slice(0, 10));
  };

  return (
    <div className="math-toolkit">
      <div className="math-toolkit-categories">
        {Object.keys(MATH_SYMBOLS).map((category) => (
          <button
            key={category}
            className={`category-btn ${activeCategory === category ? 'active' : ''}`}
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      {recentSymbols.length > 0 && (
        <div className="math-toolkit-recent">
          <span className="recent-label">Recent:</span>
          {recentSymbols.map((symbol) => {
            const found = Object.values(MATH_SYMBOLS).flat().find(s => s.symbol === symbol);
            return found ? (
              <button
                key={symbol}
                className="symbol-btn"
                onClick={() => handleSymbolClick(found.symbol, found.latex)}
                title={found.label}
              >
                {found.symbol}
              </button>
            ) : null;
          })}
        </div>
      )}

      <div className="math-toolkit-grid">
        {MATH_SYMBOLS[activeCategory as keyof typeof MATH_SYMBOLS].map((item) => (
          <button
            key={item.symbol}
            className="symbol-btn"
            onClick={() => handleSymbolClick(item.symbol, item.latex)}
            title={item.label}
          >
            <span className="symbol">{item.symbol}</span>
            <span className="symbol-label">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="math-toolkit-custom">
        <input
          type="text"
          placeholder="Type custom LaTeX: \\frac{x}{y}"
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              onInsertLatex((e.target as HTMLInputElement).value);
              (e.target as HTMLInputElement).value = '';
            }
          }}
        />
      </div>
    </div>
  );
};