import type { ReactNode } from 'react';

export const MarkdownViewer = ({ content }: { content: string }) => {
    const normalized = content.replace(/\\n/g, '\n');

    const renderInline = (line: string) => {
        const parts = line.split(/(\*\*.*?\*\*)/g);
        return parts.map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">{part.slice(2, -2)}</strong>;
            }
            return <span key={i}>{part}</span>;
        });
    };

    const lines = normalized.split('\n');
    const blocks: ReactNode[] = [];
    let listType: 'ul' | 'ol' | null = null;
    let listItems: string[] = [];

    const flushList = (key: number) => {
        if (!listType || listItems.length === 0) {
            listType = null;
            listItems = [];
            return;
        }

        if (listType === 'ul') {
            blocks.push(
                <ul key={`ul-${key}`} className="mb-4 ml-5 list-disc text-gray-700 dark:text-slate-300 space-y-1 text-base md:text-lg leading-relaxed">
                    {listItems.map((item, idx) => <li key={`ul-li-${idx}`}>{renderInline(item)}</li>)}
                </ul>,
            );
        } else {
            blocks.push(
                <ol key={`ol-${key}`} className="mb-4 ml-5 list-decimal text-gray-700 dark:text-slate-300 space-y-1 text-base md:text-lg leading-relaxed">
                    {listItems.map((item, idx) => <li key={`ol-li-${idx}`}>{renderInline(item)}</li>)}
                </ol>,
            );
        }

        listType = null;
        listItems = [];
    };

    lines.forEach((rawLine, idx) => {
        const line = rawLine.trimEnd();
        const trimmed = line.trim();

        if (trimmed === '') {
            flushList(idx);
            return;
        }

        if (trimmed.startsWith('# ')) {
            flushList(idx);
            blocks.push(<h2 key={`h1-${idx}`} className="text-2xl md:text-3xl font-black mt-8 mb-4 text-slate-900 dark:text-white font-serif">{trimmed.replace(/^#\s+/, '')}</h2>);
            return;
        }

        if (trimmed.startsWith('## ')) {
            flushList(idx);
            blocks.push(<h3 key={`h2-${idx}`} className="text-xl md:text-2xl font-bold mt-7 mb-3 text-slate-900 dark:text-white font-serif">{trimmed.replace(/^##\s+/, '')}</h3>);
            return;
        }

        if (trimmed.startsWith('### ')) {
            flushList(idx);
            blocks.push(<h4 key={`h3-${idx}`} className="text-lg md:text-xl font-bold mt-6 mb-3 text-slate-900 dark:text-white font-serif">{trimmed.replace(/^###\s+/, '')}</h4>);
            return;
        }

        if (trimmed.startsWith('#### ')) {
            flushList(idx);
            blocks.push(<h5 key={`h4-${idx}`} className="text-base md:text-lg font-bold mt-5 mb-2 text-slate-800 dark:text-slate-100">{trimmed.replace(/^####\s+/, '')}</h5>);
            return;
        }

        if (/^[-*]\s+/.test(trimmed)) {
            const item = trimmed.replace(/^[-*]\s+/, '');
            if (listType !== 'ul') {
                flushList(idx);
                listType = 'ul';
            }
            listItems.push(item);
            return;
        }

        if (/^\d+\.\s+/.test(trimmed)) {
            const item = trimmed.replace(/^\d+\.\s+/, '');
            if (listType !== 'ol') {
                flushList(idx);
                listType = 'ol';
            }
            listItems.push(item);
            return;
        }

        flushList(idx);
        blocks.push(
            <p key={`p-${idx}`} className="mb-4 text-gray-700 dark:text-slate-300 leading-relaxed text-base md:text-lg">
                {renderInline(trimmed)}
            </p>,
        );
    });
    flushList(lines.length + 1);

    return (
        <div className="article-content">
            {blocks}
        </div>
    );
};
