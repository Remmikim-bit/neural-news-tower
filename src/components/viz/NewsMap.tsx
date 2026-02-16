import React, { useMemo, useRef } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';

interface MapPoint {
    lat: number;
    lng: number;
    size: number;
    color: string;
}

const buildMockPoints = (count: number): MapPoint[] =>
    [...Array(count).keys()].map((index) => ({
        lat: Math.sin(index * 0.73) * 70,
        lng: Math.cos(index * 1.11) * 160,
        size: 0.08 + (index % 5) * 0.05,
        color: index % 2 === 0 ? '#00f2ff' : '#ff0033',
    }));

export const NewsMap: React.FC = () => {
    const globeEl = useRef<GlobeMethods | undefined>(undefined);
    const points = useMemo<MapPoint[]>(
        () => buildMockPoints(20),
        [],
    );

    return (
        <div className="w-full h-full relative bg-bloomberg-bg overflow-hidden glass-panel flex items-center justify-center">
            <div className="absolute top-4 left-4 z-10 pointer-events-none">
                <h3 className="text-bloomberg-neon font-bold text-sm">GEOSPATIAL INTEL</h3>
                <p className="text-[10px] text-gray-500">LIVE HEATMAP</p>
            </div>
            <Globe
                ref={globeEl}
                globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
                pointsData={points}
                pointAltitude="size"
                pointColor="color"
                pointRadius={0.5}
                pointsMerge={true}
                animateIn={true}
                backgroundColor="rgba(0,0,0,0)"
                width={400} // Temporary fixed size
                height={400}
            />
        </div>
    );
};
