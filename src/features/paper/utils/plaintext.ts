/** The paper as plain text, for sharing in a message. */
export function paperText(sheet: HTMLElement): string {
  const lines = sheet.innerText
    .split('\n')
    .map((l) => l.replace(/\t+/g, '    ').trim())
    .filter(Boolean);
  return lines.join('\n');
}
