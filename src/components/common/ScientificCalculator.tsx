import React, { useState } from 'react';
import './ScientificCalculator.css';

export const ScientificCalculator: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [memory, setMemory] = useState<number | null>(null);

  const handleNumber = (num: string) => {
    setDisplay(prev => prev === '0' ? num : prev + num);
  };

  const handleOperator = (op: string) => {
    setExpression(display + ' ' + op + ' ');
    setDisplay('0');
  };

  const handleCalculate = () => {
    try {
      const result = Function('"use strict"; return (' + expression + display + ')')();
      setDisplay(String(result));
      setExpression('');
    } catch {
      setDisplay('Error');
    }
  };

  const handleClear = () => {
    setDisplay('0');
    setExpression('');
  };

  const handleScientific = (func: string) => {
    const num = parseFloat(display);
    let result: number;
    switch (func) {
      case 'sin': result = Math.sin(num); break;
      case 'cos': result = Math.cos(num); break;
      case 'tan': result = Math.tan(num); break;
      case 'log': result = Math.log10(num); break;
      case 'ln': result = Math.log(num); break;
      case 'sqrt': result = Math.sqrt(num); break;
      case 'square': result = num * num; break;
      case 'cube': result = num * num * num; break;
      case 'factorial':
        if (num < 0 || !Number.isInteger(num)) { setDisplay('Error'); return; }
        result = factorial(num);
        break;
      default: return;
    }
    setDisplay(String(result));
  };

  const factorial = (n: number): number => {
    if (n === 0 || n === 1) return 1;
    return n * factorial(n - 1);
  };

  const buttons = [
    ['sin', 'cos', 'tan', 'log', 'ln'],
    ['√', 'x²', 'x³', 'n!', 'π'],
    ['7', '8', '9', '÷', 'C'],
    ['4', '5', '6', '×', '⌫'],
    ['1', '2', '3', '−', '='],
    ['0', '.', '±', '+', ''],
  ];

  return (
    <div className="scientific-calculator">
      <div className="calc-display">
        <div className="calc-expression">{expression}</div>
        <div className="calc-result">{display}</div>
      </div>

      <div className="calc-buttons">
        {buttons.map((row, rowIndex) => (
          <div key={rowIndex} className="calc-row">
            {row.map((btn) => {
              if (!btn) return <div key="empty" className="calc-btn empty" />;
              
              const isNumber = /^[0-9.]$/.test(btn);
              const isOperator = ['+', '−', '×', '÷'].includes(btn);
              const isScientific = ['sin', 'cos', 'tan', 'log', 'ln', '√', 'x²', 'x³', 'n!', 'π'].includes(btn);
              const isSpecial = ['C', '⌫', '=', '±'].includes(btn);

              return (
                <button
                  key={btn}
                  className={`calc-btn ${isNumber ? 'number' : ''} ${isOperator ? 'operator' : ''} ${isScientific ? 'scientific' : ''} ${isSpecial ? 'special' : ''}`}
                  onClick={() => {
                    if (isNumber) handleNumber(btn);
                    else if (isOperator) handleOperator(btn === '×' ? '*' : btn === '÷' ? '/' : btn);
                    else if (btn === '=') handleCalculate();
                    else if (btn === 'C') handleClear();
                    else if (btn === '⌫') setDisplay(prev => prev.length > 1 ? prev.slice(0, -1) : '0');
                    else if (btn === '±') setDisplay(prev => String(-parseFloat(prev)));
                    else if (btn === 'π') setDisplay(String(Math.PI));
                    else if (isScientific) handleScientific(btn === '√' ? 'sqrt' : btn === 'x²' ? 'square' : btn === 'x³' ? 'cube' : btn === 'n!' ? 'factorial' : btn);
                  }}
                >
                  {btn}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};