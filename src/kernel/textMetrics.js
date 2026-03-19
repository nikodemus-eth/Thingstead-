// eslint-disable-next-line no-misleading-character-class -- intentional zero-width and Unicode spacing coverage
const NON_SIGNIFICANT_WHITESPACE_RE = /[\s\u200B\u200C\u200D\uFEFF\u00A0\u2000-\u200A\u2028\u2029]+/gu;

export function countNonWhitespaceChars(value) {
  if (typeof value !== "string") return 0;
  return value.replace(NON_SIGNIFICANT_WHITESPACE_RE, "").length;
}
