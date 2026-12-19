import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/**
 * Renders question text written as Markdown with LaTeX maths:
 * inline maths between $...$ and display maths between $$...$$.
 * Tables use Markdown pipes: | Part | Answer | Marks |
 */
export function MathText({ children }: { children: string }) {
  return (
    <div className="math-text">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
      >
        {prepare(children)}
      </ReactMarkdown>
    </div>
  );
}

/**
 * Lets authors write $$ ... $$ on one line and still get centred display
 * maths, and accepts \( \) and \[ \] as well as dollars.
 * Table rows (lines starting with |) are left alone so tables still work.
 */
function prepare(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m: string) => `$$${m}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m: string) => `$${m}$`)
    .split("\n")
    .map((line) =>
      line.trimStart().startsWith("|")
        ? line
        : line.replace(/\$\$([^$]+?)\$\$/g, (_, m: string) => `\n\n$$\n${m.trim()}\n$$\n\n`),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}
