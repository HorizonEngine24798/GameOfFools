/**
 * Safe PEMDAS evaluator for small arithmetic tile sets (no eval()).
 * Finds the best valid expression value closest to `target` using a player's tiles.
 */
export function applyOp(a, op, b) {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '*' || op === '×') return a * b;
  if (op === '/' || op === '÷') return b === 0 ? null : Math.trunc(a / b);
  return null;
}

export function bestEquationValue(nums, ops, target = 10) {
  if (nums.length === 0) return { bestVal: 0, expr: '0', dist: Math.abs(target) };
  let bestVal = nums[0];
  let bestExpr = String(nums[0]);
  let bestDist = Math.abs(nums[0] - target);

  // Check 2-number and 3-number combinations
  for (let i = 0; i < nums.length; i++) {
    const d1 = Math.abs(nums[i] - target);
    if (d1 < bestDist) { bestDist = d1; bestVal = nums[i]; bestExpr = String(nums[i]); }
    for (let j = 0; j < nums.length; j++) {
      if (i === j) continue;
      for (const op of ops) {
        const v2 = applyOp(nums[i], op, nums[j]);
        if (v2 === null) continue;
        const d2 = Math.abs(v2 - target);
        if (d2 < bestDist) { bestDist = d2; bestVal = v2; bestExpr = `${nums[i]} ${op} ${nums[j]}`; }
        if (ops.length >= 2 && nums.length >= 3) {
          for (let k = 0; k < nums.length; k++) {
            if (k === i || k === j) continue;
            for (const op2 of ops) {
              if (op2 === op && ops.filter((x) => x === op).length < 2) continue;
              const v3 = applyOp(v2, op2, nums[k]);
              if (v3 === null) continue;
              const d3 = Math.abs(v3 - target);
              if (d3 < bestDist) {
                bestDist = d3;
                bestVal = v3;
                bestExpr = `(${nums[i]} ${op} ${nums[j]}) ${op2} ${nums[k]}`;
              }
            }
          }
        }
      }
    }
  }
  return { bestVal, expr: bestExpr, dist: bestDist };
}
