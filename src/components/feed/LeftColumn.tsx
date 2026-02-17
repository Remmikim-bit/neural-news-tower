import React from 'react';
import type { NewsArticle } from '../../types';

interface LeftColumnProps {
    articles: NewsArticle[];
    onSelectArticle: (article: NewsArticle) => void;
    title?: string;
}

export const LeftColumn: React.FC<LeftColumnProps> = ({
    articles,
    onSelectArticle,
    title = "Daily Briefing"
}) => {
    return (
        <div className="h-full flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                    {title}
                </h2>
            </div>
            
            <div className="flex-1 overflow-y-auto">
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {articles.map((article) => (
                        <button
                            key={article.id}
                            onClick={() => onSelectArticle(article)}
                            className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group flex gap-3"
                        >
                            {article.imageUrl && (
                                <div className="w-16 h-16 shrink-0 rounded overflow-hidden bg-slate-200 dark:bg-slate-800">
                                    <img 
                                        src={article.imageUrl} 
                                        alt="" 
                                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                                    />
                                </div>
                            )}
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">
                                        {article.source}
                                    </span>
                                    <span className="text-[10px] text-slate-400">• {new Date(article.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                </div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-3">
                                    {article.title}
                                </h3>
                                <div className="mt-2 flex items-center gap-2">
                                     <div className="h-1 w-full max-w-[60px] bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                                        {/* Mock bias bar for list items */}
                                        <div className="h-full bg-blue-500 w-[30%]" />
                                        <div className="h-full bg-slate-300 w-[40%]" />
                                        <div className="h-full bg-red-500 w-[30%]" />
                                     </div>
                                     <span className="text-[9px] text-slate-400">100+ sources</span>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
