import { useNavigate } from 'react-router-dom';
import { PersonGraph } from '../components/viz/PersonGraph';
import { useNews } from '../hooks/useNews';
import { useUIStore } from '../store/useUIStore';

export const PersonMapPage = () => {
    const navigate = useNavigate();
    const locale = useUIStore((state) => state.locale);
    const { articles } = useNews(locale);

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <div className="px-5 py-4 border-b border-slate-300 dark:border-slate-700 flex items-end justify-between gap-4">
                    <div>
                        <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 font-black mb-1">People Intelligence</p>
                        <h2 className="font-black text-2xl text-slate-900 dark:text-white">Person Node Map</h2>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">공동 출현 인물 관계를 중심으로 사건 축을 파악합니다.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => navigate('/')}
                            className="px-3 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wider"
                        >
                            피드
                        </button>
                        <button
                            onClick={() => navigate('/graph')}
                            className="px-3 py-2 border border-blue-600 text-blue-700 dark:text-blue-300 text-xs font-black uppercase tracking-wider"
                        >
                            엔티티 맵
                        </button>
                    </div>
                </div>

                <div className="h-[72vh]">
                    <PersonGraph articles={articles} />
                </div>
            </div>
        </div>
    );
};
