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
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .replace(/\$([A-Za-z0-9_+\-*/=^().,\s\\{}<>|]+)\$/g, (_, expr) => {
          const trimmed = expr.trim();
          // Skip currency patterns such as "$10 and $20"
          if (/^\d/.test(trimmed) && !/[\\^_=]/.test(trimmed)) return `$${expr}$`;
          const pretty = trimmed
            .replace(/\\times\b/g, "×")
            .replace(/\\cdot\b/g, "·")
            .replace(/\\approx\b/g, "≈")
            .replace(/\\le(?:q)?\b/g, "≤")
            .replace(/\\ge(?:q)?\b/g, "≥")
            .replace(/\\neq\b/g, "≠")
            .replace(/\\in\b/g, "∈")
            .replace(/\\sum\b/g, "∑")
            .replace(/\\prod\b/g, "∏")
            .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
            .replace(/\\alpha\b/g, "α")
            .replace(/\\beta\b/g, "β")
            .replace(/\\gamma\b/g, "γ")
            .replace(/\\delta\b/g, "δ")
            .replace(/\\theta\b/g, "θ")
            .replace(/\\lambda\b/g, "λ")
            .replace(/\\tau\b/g, "τ")
            .replace(/\\sigma\b/g, "σ")
            .replace(/\\sim\b/g, "~")
            .replace(/\\to\b/g, "→")
            .replace(/\\%/g, "%");
          return `\`${pretty}\``;
        })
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
