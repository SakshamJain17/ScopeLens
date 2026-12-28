// Browser-side masking. The original never needs to leave the browser in local mode.
export function maskPrivateText(original: string) {
  const entries: { token: string; original: string }[] = [];
  const save = (value: string) => {
    const token = `[PRIVATE_${entries.length + 1}]`;
    entries.push({ token, original: value });
    return token;
  };
  let masked = original.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, save);
  masked = masked.replace(/https?:\/\/[^\s<>]+/gi, save);
  masked = masked.replace(
    /(?<![\w₹$€£])\+?\d[\d ()-]{7,}\d\b/g,
    (value, offset: number, text: string) => {
      const digits = value.replace(/\D/g, "");
      if (
        digits.length < 10 ||
        digits.length > 15 ||
        /(?:budget|cost|price|INR|USD|Rs\.?|₹|\$)\s*$/i.test(
          text.slice(Math.max(0, offset - 20), offset),
        )
      )
        return value;
      return save(value);
    },
  );
  return { masked, entries };
}
export function restoreText(
  text: string,
  entries: { token: string; original: string }[],
) {
  return text.replace(
    /\[PRIVATE_\d+\]/g,
    (token) => entries.find((e) => e.token === token)?.original ?? token,
  );
}
