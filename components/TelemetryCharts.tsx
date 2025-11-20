import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { FlightData } from '../types';

interface TelemetryChartsProps {
  data: FlightData[];
}

export const TelemetryCharts: React.FC<TelemetryChartsProps> = ({ data }) => {
  // Only show last 50 points to keep it clean if long
  const displayData = data.length > 100 ? data.slice(data.length - 100) : data;

  return (
    <div className="grid grid-cols-2 gap-4 h-48 w-full">
      <div className="bg-space-800 rounded-lg border border-space-700 p-2 shadow-inner flex flex-col">
        <h4 className="text-xs font-mono text-gray-400 mb-1 ml-1">ALTITUDE PROFILE</h4>
        <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={displayData}>
                <defs>
                <linearGradient id="colorAlt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
                <YAxis hide domain={[0, 'auto']} />
                <Line type="monotone" dataKey="altitude" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="altitude" stroke="#3B82F6" fillOpacity={1} fill="url(#colorAlt)" />
            </AreaChart>
            </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-space-800 rounded-lg border border-space-700 p-2 shadow-inner flex flex-col">
        <h4 className="text-xs font-mono text-gray-400 mb-1 ml-1">VELOCITY TELEMETRY</h4>
        <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
            <LineChart data={displayData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
                <YAxis hide />
                <Line type="monotone" dataKey="velocity" stroke="#10B981" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="thrust" stroke="#EF4444" strokeWidth={1} dot={false} strokeDasharray="2 2" isAnimationActive={false} />
            </LineChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
