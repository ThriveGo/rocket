import React, { useEffect, useRef } from 'react';
import { MissionLogEntry } from '../types';
import { Terminal, Bot, Cpu } from 'lucide-react';

interface MissionLogProps {
  logs: MissionLogEntry[];
}

export const MissionLog: React.FC<MissionLogProps> = ({ logs }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="flex flex-col h-full bg-space-800 rounded-xl border border-space-700 overflow-hidden shadow-lg">
      <div className="p-3 bg-space-700 border-b border-space-600 flex items-center gap-2">
        <Terminal size={18} className="text-space-accent" />
        <h3 className="font-mono text-sm font-bold text-gray-200 tracking-wider">MISSION CONTROL LOG</h3>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {logs.map((log) => (
          <div key={log.id} className={`flex gap-3 ${log.sender === 'SYSTEM' ? 'opacity-70' : 'opacity-100'}`}>
            <div className="mt-1 shrink-0">
              {log.sender === 'AI_MC' ? (
                <div className="w-8 h-8 rounded-full bg-purple-900/50 flex items-center justify-center border border-purple-500/30">
                  <Bot size={16} className="text-purple-400" />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-900/50 flex items-center justify-center border border-blue-500/30">
                  <Cpu size={16} className="text-blue-400" />
                </div>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-bold ${log.sender === 'AI_MC' ? 'text-purple-400' : 'text-blue-400'}`}>
                  {log.sender === 'AI_MC' ? 'FLIGHT DIRECTOR' : 'TELEMETRY'}
                </span>
                <span className="text-[10px] text-gray-500 font-mono">
                  T+{log.timestamp.toFixed(1)}s
                </span>
              </div>
              <p className={`text-sm leading-relaxed ${log.sender === 'SYSTEM' ? 'font-mono text-xs text-gray-400' : 'text-gray-200'}`}>
                {log.message}
              </p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
};
