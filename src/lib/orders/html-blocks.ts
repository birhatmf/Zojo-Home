export type TextRun = { text: string; bold: boolean };
export type TextBlock = { type: "heading" | "paragraph" | "item"; marker?: string; runs: TextRun[] };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };

const decode = (text: string) =>
  text.replace(/&(#?\w+);/g, (match, name: string) => {
    if (name in ENTITIES) return ENTITIES[name];
    if (/^#\d+$/.test(name)) return String.fromCodePoint(Number(name.slice(1)));
    return match;
  });

/**
 * `sanitizeCmsContent` çıktısını (dar bir etiket kümesi) PDF'e yazılacak düz
 * bloklara çevirir. Genel amaçlı bir HTML ayrıştırıcı değildir.
 */
export function htmlToBlocks(html: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  const lists: { ordered: boolean; count: number }[] = [];
  let current: TextBlock | null = null;
  let marker: string | undefined;
  let bold = 0;

  const start = (type: TextBlock["type"]) => {
    flush();
    current = { type, runs: [] };
  };
  const flush = () => {
    if (current?.runs.some((run) => run.text.trim())) blocks.push(current);
    current = null;
  };

  for (const [token, tag] of html.matchAll(/<\/?([a-z0-9]+)[^>]*>|[^<]+/gi)) {
    const closing = token.startsWith("</");
    switch (tag?.toLowerCase()) {
      case undefined: {
        const text = decode(token).replace(/\s+/g, " ");
        if (!current) {
          if (!text.trim()) break;
          current = { type: lists.length ? "item" : "paragraph", marker, runs: [] };
          marker = undefined;
        }
        (current as TextBlock).runs.push({ text, bold: bold > 0 });
        break;
      }
      case "strong":
        bold += closing ? -1 : 1;
        break;
      case "br":
        (current as TextBlock | null)?.runs.push({ text: "\n", bold: false });
        break;
      case "ul":
      case "ol":
        flush();
        if (closing) lists.pop();
        else lists.push({ ordered: tag.toLowerCase() === "ol", count: 0 });
        break;
      case "li": {
        flush();
        const list = lists.at(-1);
        if (!closing && list) marker = list.ordered ? `${++list.count}.` : "•";
        break;
      }
      case "h2":
      case "h3":
      case "h4":
        if (closing) flush();
        else start("heading");
        break;
      case "p":
      case "blockquote":
        flush();
        break;
    }
  }
  flush();
  return blocks;
}
