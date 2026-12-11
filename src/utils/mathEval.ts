/**
 * Safe arithmetic evaluator supporting +, -, *, /, ×, ÷, %, and parentheses.
 * Avoids eval() for strict CSP compliance.
 */
export function evaluateBasicMath(rawExpr: string): number | null {
  const cleaned = rawExpr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!cleaned) return null;

  const tokens: Array<string | number> = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (
      (ch >= '0' && ch <= '9') ||
      ch === '.' ||
      ((ch === '-' || ch === '+') &&
        (tokens.length === 0 || typeof tokens[tokens.length - 1] === 'string') &&
        tokens[tokens.length - 1] !== ')' &&
        tokens[tokens.length - 1] !== '%')
    ) {
      let numStr = ch;
      i++;
      while (i < cleaned.length && ((cleaned[i] >= '0' && cleaned[i] <= '9') || cleaned[i] === '.')) {
        numStr += cleaned[i];
        i++;
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) return null;
      tokens.push(val);
    } else if ('+-*/%()'.includes(ch)) {
      tokens.push(ch);
      i++;
    } else {
      return null;
    }
  }

  let pos = 0;
  function parseExpr(): number {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('DIV_ZERO');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }
  function parseFactor(): number {
    let val: number;
    const tok = tokens[pos];
    if (tok === '(') {
      pos++;
      val = parseExpr();
      if (tokens[pos] === ')') pos++;
    } else if (typeof tok === 'number') {
      pos++;
      val = tok;
    } else {
      throw new Error('SYNTAX');
    }
    while (pos < tokens.length && tokens[pos] === '%') {
      pos++;
      val = val / 100;
    }
    return val;
  }

  try {
    const res = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(res)) return null;
    return Math.round(res * 1e10) / 1e10;
  } catch {
    return null;
  }
}

/**
 * Checks whether a query string looks like a math calculation (contains at least one operator or %).
 */
export function isMathExpressionQuery(query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed) return false;
  return /[0-9)]/.test(trimmed) && /[+\-*/×÷%]/.test(trimmed);
}
