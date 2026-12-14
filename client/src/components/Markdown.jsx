import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

function flattenText(node) {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (node?.props?.children) return flattenText(node.props.children);
  return "";
}

function normalizeCjkStrong(markdown) {
  if (!markdown) return "";
  return String(markdown)
    .split(/(```[\s\S]*?```|`[^`\n]+`)/g)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .replace(/([\u4e00-\u9fff])(\*\*[“‘"'（(【《〈[{])/g, "$1 $2")
        .replace(/([”’"'）)】》〉\]}]\*\*)(?=[\u4e00-\u9fff])/g, "$1 ");
    })
    .join("");
}

function CodeBlock({ children, ...props }) {
  const [copied, setCopied] = useState(false);
  const text = flattenText(children);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard may be unavailable on http
    }
  }

  return (
    <div className="code-wrap">
      <button type="button" className="copy-btn" onClick={copy} aria-label="复制代码">
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "已复制" : "复制"}
      </button>
      <pre {...props}>{children}</pre>
    </div>
  );
}

export default function Markdown({ children, className = "" }) {
  return (
    <div className={`markdown ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: linkChildren }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {linkChildren}
            </a>
          ),
          pre: CodeBlock,
        }}
      >
        {normalizeCjkStrong(children)}
      </ReactMarkdown>
    </div>
  );
}
