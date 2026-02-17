import React from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';

export interface BiasChartDatum {
    subject: string;
    left: number;
    right: number;
    fullMark?: number;
}

interface BiasChartProps {
    data: BiasChartDatum[];
    leftLabel?: string;
    rightLabel?: string;
}

export const BiasChart: React.FC<BiasChartProps> = ({
    data,
    leftLabel = 'Progressive Frame',
    rightLabel = 'Conservative Frame',
}) => {
    return (
        <div className="w-full h-full min-h-[250px] relative">
            <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data.length > 0 ? data : [{ subject: 'N/A', left: 0, right: 0, fullMark: 100 }]}>
                    <PolarGrid stroke="#334155" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                        name={leftLabel}
                        dataKey="left"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        fill="#38bdf8"
                        fillOpacity={0.16}
                    />
                    <Radar
                        name={rightLabel}
                        dataKey="right"
                        stroke="#fb7185"
                        strokeWidth={2}
                        fill="#fb7185"
                        fillOpacity={0.14}
                    />
                    <Tooltip
                        contentStyle={{ backgroundColor: '#020617', border: '1px solid #334155', color: '#fff' }}
                        itemStyle={{ fontSize: '12px' }}
                    />
                </RadarChart>
            </ResponsiveContainer>
            <div className="absolute top-2 right-2 flex flex-col gap-1 text-[10px] text-gray-500">
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-sky-400"></div> {leftLabel}</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-rose-400"></div> {rightLabel}</div>
            </div>
        </div>
    );
};
