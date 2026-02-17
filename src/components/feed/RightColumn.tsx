import React from 'react';
import type { NewsArticle } from '../../types';

interface RightColumnProps {
    blindspotArticles: NewsArticle[];
    onSelectArticle: (article: NewsArticle) => void;
}

export const RightColumn: React.FC<RightColumnProps> = ({
    blindspotArticles,
    onSelectArticle
}) => {
    return (
        <div className="p-5 h-full bg-slate-50 dark:bg-slate-900/30">
             <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-white flex items-center justify-center text-white dark:text-slate-900 font-black text-xs">
                    BS
                </div>
                <div>
                    <h2 className="text-lg font-black text-slate-900 dark:text-white leading-none uppercase tracking-tight">Blindspot</h2>
                    <p className="text-[10px] text-slate-500 font-medium">Stories you might be missing</p>
                </div>
            </div>

            <div className="space-y-4">
                {blindspotArticles.map((article) => (
                    <div 
                        key={article.id} 
                        onClick={() => onSelectArticle(article)}
                        className="group cursor-pointer bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5"
                    >
                         {/* Card Header with Bias Analysis */}
                        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                             <div className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-wide">
                                Blindspot
                             </div>
                             <div className="text-[10px] font-medium text-slate-500">
                                16 Sources
                             </div>
                        </div>

                        {/* Card Content */}
                        <div className="p-4 relative">
                             {/* Small distribution bar overlay or inline */}
                             <div className="flex h-1.5 w-full rounded-full overflow-hidden mb-3">
                                <div className="h-full bg-blue-500 w-[8%]" title="Left: 8%" />
                                <div className="h-full bg-slate-200 w-[50%]" title="Center: 50%" />
                                <div className="h-full bg-red-500 w-[42%]" title="Right: 42%" />
                             </div>

                             <h3 className="font-bold text-slate-900 dark:text-white leading-tight mb-2 group-hover:text-blue-600">
                                {article.title}
                             </h3>
                             
                             <p className="text-xs text-slate-500 line-clamp-2">
                                {article.summary}
                             </p>
                        </div>
                    </div>
                ))}

                 {/* Promo Box */}
                 <div className="mt-8 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl p-5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-white/10 to-transparent rounded-bl-full transform translate-x-8 -translate-y-8" />
                    <h4 className="font-bold text-lg mb-2 relative z-10">See the full picture</h4>
                    <p className="text-xs text-white/70 dark:text-slate-600/80 mb-4 relative z-10">
                        Get a balanced view of every story with our bias analysis tools.
                    </p>
                    <button className="w-full py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-black uppercase tracking-widest rounded transition-transform active:scale-95">
                        Subscribe
                    </button>
                 </div>
            </div>
        </div>
    );
};
