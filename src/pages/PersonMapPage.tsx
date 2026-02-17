import { useNavigate } from 'react-router-dom';
import { PersonGraph } from '../components/viz/PersonGraph';
import { useNews } from '../hooks/useNews';
import { useUIStore } from '../store/useUIStore';

export const PersonMapPage = () => {
    const navigate = useNavigate();
    const locale = useUIStore((state) => state.locale);
    const { articles } = useNews(locale);

    return (
        <div className="fixed inset-0 bg-[#0f1115] z-[100] flex flex-col">
            <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                <button
                    onClick={() => navigate('/')}
                    className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white text-sm font-bold"
                >
                    피드
                </button>
                <button
                    onClick={() => navigate('/graph')}
                    className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white text-sm font-bold"
                >
                    엔티티 맵
                </button>
            </div>

            <div className="absolute top-4 right-4 z-10 bg-black/40 border border-white/10 rounded-xl p-4 text-slate-200">
                <h2 className="font-black text-sm uppercase tracking-wider">Person Node Map</h2>
                <p className="text-xs text-slate-400 mt-1">공동 출현 인물 관계 + 물리 엔진 기반 배치</p>
            </div>

            <div className="flex-1">
                <PersonGraph articles={articles} />
            </div>
        </div>
    );
};
