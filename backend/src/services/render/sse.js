/**
 * Parses a Server-Sent Events buffer. Returns complete JSON events and the unparsed remainder.
 * Events whose data is not valid JSON are skipped.
 */
function parseSseBuffer(buffer) {
  const blocks = String(buffer).split(/\r?\n\r?\n/);
  const rest = blocks.pop();
  const events = [];
  for (const block of blocks) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data));
    } catch {
      // Ignore malformed events.
    }
  }
  return { events, rest };
}

module.exports = { parseSseBuffer };
