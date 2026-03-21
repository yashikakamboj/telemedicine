export function interpolateText(
  text?: string,
  calculations: Record<string, unknown> = {},
  answers: Record<string, unknown> = {}
): string {
  if (!text) return "";

  const result = text.replace(/\$\{([^}]+)\}/g, (_match, rawExpression) => {
    const expression = String(rawExpression || "").trim();
    if (!expression) return "";

    if (expression.startsWith("calc.")) {
      const key = expression.replace(/^calc\./, "");
      const value = calculations[key];
      return value === null || value === undefined ? "" : String(value);
    }

    const value = answers[expression];
    return value === null || value === undefined ? "" : String(value);
  });

  return result
    .replace(/\s{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
