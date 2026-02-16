import { useEffect, useMemo, useRef } from 'react';
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d';
import type { GraphLink, GraphNode, NewsArticle } from '../../types';
import { buildPersonGraphData } from '../../lib/personGraph';

interface PersonGraphProps {
    articles: NewsArticle[];
}

export const PersonGraph = ({ articles }: PersonGraphProps) => {
    const fgRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
    const data = useMemo(() => buildPersonGraphData(articles), [articles]);

    useEffect(() => {
        const graph = fgRef.current;
        if (!graph) {
            return;
        }

        const charge = graph.d3Force('charge') as { strength?: (value: number) => unknown };
        charge?.strength?.(-240);

        const linkForce = graph.d3Force('link') as {
            distance?: (distanceAccessor: (link: GraphLink) => number) => unknown;
            strength?: (strengthAccessor: (link: GraphLink) => number) => unknown;
        };

        linkForce?.distance?.((link) => Math.max(50, 150 - link.width * 18));
        linkForce?.strength?.((link) => Math.min(0.95, 0.25 + link.width * 0.22));

    }, [data]);

    if (data.nodes.length === 0) {
        return (
            <div className="h-full flex items-center justify-center bg-[#0f1115] text-slate-400">
                인물 노드 데이터가 충분하지 않습니다.
            </div>
        );
    }

    return (
        <div className="h-full relative bg-[#0f1115]">
            <ForceGraph2D
                ref={fgRef}
                graphData={data}
                backgroundColor="#0f1115"
                nodeRelSize={1}
                d3AlphaDecay={0.018}
                d3VelocityDecay={0.25}
                cooldownTicks={180}
                linkColor={() => 'rgba(148, 163, 184, 0.35)'}
                linkWidth={(link) => (link as GraphLink).width}
                nodeVal={(node) => (node as GraphNode).val}
                nodeLabel={(node) => `${(node as GraphNode).name}`}
                nodeCanvasObject={(node, ctx, globalScale) => {
                    const graphNode = node as GraphNode;
                    const radius = graphNode.val;
                    const label = graphNode.name;
                    const fontSize = Math.max(10 / globalScale, 3);

                    ctx.beginPath();
                    ctx.arc(node.x ?? 0, node.y ?? 0, radius, 0, 2 * Math.PI, false);
                    ctx.fillStyle = graphNode.color ?? '#38bdf8';
                    ctx.shadowBlur = 20;
                    ctx.shadowColor = graphNode.color ?? '#38bdf8';
                    ctx.fill();
                    ctx.shadowBlur = 0;

                    if (globalScale > 1.3) {
                        ctx.font = `600 ${fontSize}px ui-sans-serif`;
                        ctx.fillStyle = 'rgba(226, 232, 240, 0.95)';
                        const textWidth = ctx.measureText(label).width;
                        ctx.fillText(label, (node.x ?? 0) - textWidth / 2, (node.y ?? 0) + radius + fontSize + 2);
                    }
                }}
                onEngineStop={() => fgRef.current?.zoomToFit(400, 50)}
            />

            <div className="absolute bottom-4 left-4 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-slate-300">
                Nodes {data.nodes.length} | Links {data.links.length}
            </div>
        </div>
    );
};
