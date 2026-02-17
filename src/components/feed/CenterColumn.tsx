import React from 'react';
import { NewsArticle } from '../../types';
import { ChevronRight } from 'lucide-react'; // Assuming lucide-react or similar is available or use the project's icon lib

// Fallback icon if not available
const ArrowRight = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
    </svg>
);

interface CenterColumnProps {
    heroArticle?: NewsArticle;
    feedArticles: NewsArticle[];
    onOpenTimeline: (id: string) => void;
}

const BiasBar = ({ bias }: { bias: number }) => {
    // Mock distribution based on single bias score for visualization
    // In a real app, this would come from aggregated coverage data
    
    let left = 33;
    let center = 34;
    let right = 33;
    
    if (bias < 40) {
        left = 60; center = 25; right = 15;
    } else if (bias > 60) {
        left = 15; center = 25; right = 60;
    } else {
        left = 25; center = 50; right = 25;
    }

    return (
        <div className="w-full">
            <div className="flex h-6 w-full rounded-sm overflow-hidden text-[10px] font-bold text-white leading-6 text-center shadow-sm">
                <div style={{ width: `${left}%` }} className="bg-blue-600 flex items-center justify-center">
                    {left > 15 && `Left ${left}%`}
                </div>
                <div style={{ width: `${center}%` }} className="bg-slate-200 text-slate-600 flex items-center justify-center">
                    {center > 15 && `Center ${center}%`}
                </div>
                <div style={{ width: `${right}%` }} className="bg-red-600 flex items-center justify-center">
                    {right > 15 && `Right ${right}%`}
                </div>
            </div>
        </div>
    );
};

export const CenterColumn: React.FC<CenterColumnProps> = ({
    heroArticle,
    feedArticles,
    onOpenTimeline
}) => {
    if (!heroArticle) return null;

    return (
        <div className="flex flex-col h-full">
            {/* Hero Section */}
            <div className="relative group cursor-pointer" onClick={() => onOpenTimeline(heroArticle.id)}>
                <div className="aspect-[16/9] w-full overflow-hidden bg-slate-900">
                    <img 
                        src={heroArticle.imageUrl} 
                        alt={heroArticle.title} 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                </div>
                
                <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
                    <div className="flex items-center gap-2 mb-3">
                         <span className="bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-sm">
                            Top Story
                        </span>
                        <span className="text-white/80 text-xs font-medium">
                            {heroArticle.stats?.views ? `${(heroArticle.stats.views / 1000).toFixed(1)}k reads` : 'Just in'}
                        </span>
                        <span className="text-white/80 text-xs font-medium">• {heroArticle.runningTime || '6m read'}</span>
                    </div>
                    
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-black text-white leading-tight mb-4 drop-shadow-sm">
                        {heroArticle.title}
                    </h1>
                    
                    <p className="hidden md:block text-white/90 text-sm md:text-base line-clamp-2 max-w-2xl mb-6">
                        {heroArticle.summary}
                    </p>

                    <div className="max-w-md backdrop-blur-sm bg-black/30 p-1 rounded-md">
                        <BiasBar bias={heroArticle.bias} />
                    </div>
                </div>
            </div>

            {/* Sub-feed below hero */}
             <div className="p-6">
                <h3 className="text-xs font-black uppercase text-slate-500 tracking-widest mb-4">More Top Stories</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {feedArticles.slice(0, 4).map(article => (
                        <div key={article.id} onClick={() => onOpenTimeline(article.id)} className="group cursor-pointer">
                            <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-100 mb-3 relative">
                                <img 
                                    src={article.imageUrl} 
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute bottom-2 left-2 right-2">
                                     <div className="h-1.5 w-full bg-white/20 backdrop-blur-sm rounded-full overflow-hidden flex">
                                        <div className="h-full bg-blue-500 w-[30%]" />
                                        <div className="h-full bg-white/80 w-[40%]" />
                                        <div className="h-full bg-red-500 w-[30%]" />
                                     </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-bold text-slate-500 uppercase">{article.source}</span>
                            </div>
                            <h4 className="font-bold text-slate-900 dark:text-white leading-snug group-hover:text-blue-600 transition-colors">
                                {article.title}
                            </h4>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
