import React, { useCallback, useMemo } from 'react';
import ForceGraph2D, { type LinkObject, type NodeObject } from 'react-force-graph-2d';
import { X, Search } from '../lib/icons';
import { mockEntities, mockRelationships } from '../data/mockEntities';
import { transformToGraphData } from '../lib/graphUtils';
import type { GraphLink, GraphNode } from '../types';

interface EntityGraphViewProps {
    onBack: () => void;
    onOpenPeopleMap: () => void;
    onNodeClick?: (node: GraphNode) => void;
}

const EntityGraphView: React.FC<EntityGraphViewProps> = ({ onBack, onOpenPeopleMap, onNodeClick }) => {
    const data = useMemo(() => transformToGraphData(mockEntities, mockRelationships), []);

    const handleNodeClick = useCallback((node: NodeObject<GraphNode>) => {
        console.log('Node clicked:', node);
        if (onNodeClick) onNodeClick(node as GraphNode);
    }, [onNodeClick]);

    return (
        <div className="min-h-[calc(100vh-9rem)] animate-in fade-in duration-500">
            <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <div className="px-5 py-4 border-b border-slate-300 dark:border-slate-700 flex flex-col lg:flex-row gap-4 lg:items-end lg:justify-between">
                    <div>
                        <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 font-black mb-1">Network Intelligence</p>
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white">Entity Relationship Graph</h2>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
                            뉴스에 등장하는 인물과 조직 간의 연결 관계를 시각화합니다. 노드 크기는 등장 빈도, 링크 두께는 연관 강도를 의미합니다.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={onBack}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wider"
                        >
                            <X size={14} /> Back
                        </button>
                        <button
                            onClick={onOpenPeopleMap}
                            className="px-3 py-2 border border-blue-600 text-blue-700 dark:text-blue-300 text-xs font-black uppercase tracking-wider"
                        >
                            인물 노드 맵 보기
                        </button>
                    </div>
                </div>

                <div className="px-5 py-3 border-b border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-4 text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>인물</span>
                        <span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>조직</span>
                    </div>
                    <div className="relative w-full sm:w-64">
                        <input
                            type="text"
                            placeholder="엔티티 검색..."
                            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-10 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                        />
                        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                    </div>
                </div>

                <div className="h-[70vh] cursor-grab active:cursor-grabbing">
                <ForceGraph2D
                    graphData={data}
                    nodeLabel={(node: NodeObject<GraphNode>) => node.name}
                    nodeColor={(node: NodeObject<GraphNode>) => node.color ?? '#fff'}
                    nodeRelSize={4}
                    nodeVal={(node: NodeObject<GraphNode>) => node.val}
                    linkWidth={(link: LinkObject<GraphNode, GraphLink>) => link.width || 1}
                    linkColor={() => 'rgba(255, 255, 255, 0.15)'}
                    onNodeClick={handleNodeClick}
                    backgroundColor="#0b1220"
                    nodeCanvasObject={(node: NodeObject<GraphNode>, ctx, globalScale) => {
                        const label = node.name;
                        const fontSize = 12 / globalScale;
                        ctx.font = `${fontSize}px Inter, sans-serif`;
                        const textWidth = ctx.measureText(label).width;

                        // Draw Node
                        ctx.beginPath();
                        ctx.arc(node.x ?? 0, node.y ?? 0, node.val, 0, 2 * Math.PI, false);
                        ctx.fillStyle = node.color ?? '#fff';
                        ctx.fill();

                        // Subtle glow
                        ctx.shadowBlur = 15;
                        ctx.shadowColor = node.color ?? '#fff';

                        // Draw Label
                        if (globalScale > 1.5) {
                        ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
                        ctx.fillText(label, (node.x ?? 0) - textWidth / 2, (node.y ?? 0) + node.val + fontSize + 2);
                        }
                    }}
                />
                </div>

                <div className="px-5 py-3 border-t border-slate-300 dark:border-slate-700">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {data.nodes.length} Nodes | {data.links.length} Links
                    </p>
                </div>
            </div>
        </div>
    );
};

export default EntityGraphView;
