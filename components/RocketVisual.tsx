import React from 'react';
import { MissionStatus } from '../types';

interface RocketVisualProps {
  altitude: number;
  velocity: number;
  status: MissionStatus;
  thrustLevel: number; // 0-1
}

export const RocketVisual: React.FC<RocketVisualProps> = ({ altitude, velocity, status, thrustLevel }) => {
  // Simple viewport scaling. 
  // We map altitude 0-1000m to percentage of screen for dramatic effect near ground.
  // For high altitude, we just clamp it so it doesn't disappear.
  
  // Visual Altitude Logic:
  // Ground is at bottom: 0.
  // We want a "camera follow" effect. 
  // Let's keep the rocket relatively centered but show the ground moving away.
  // Actually, simpler: Ground is fixed at bottom. Rocket moves up. 
  // If Altitude > 400m, we switch to "Tracking Mode" where background moves instead.
  
  const isTrackingMode = altitude > 400;
  
  // Visual position (pixels from bottom)
  const visualBottom = isTrackingMode ? 400 : Math.max(0, altitude);
  
  // Background shift for parallax
  const bgPosition = isTrackingMode ? -(altitude - 400) * 0.5 : 0;

  const isEngineOn = (status === MissionStatus.ASCENT || status === MissionStatus.LANDING_BURN) && thrustLevel > 0;
  const isCrashed = status === MissionStatus.CRASHED;

  return (
    <div className="relative w-full h-full bg-gradient-to-b from-black via-slate-900 to-slate-800 overflow-hidden border-r border-space-700">
      {/* Stars Background - Animated via CSS usually, simplified here with static dots moving */}
      <div 
        className="absolute inset-0 opacity-50"
        style={{ 
          transform: `translateY(${bgPosition * 0.1}px)`,
          backgroundImage: 'radial-gradient(white 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} 
      />
      
      {/* Grid lines for altitude reference */}
      <div 
        className="absolute inset-0 w-full h-[2000px] pointer-events-none"
        style={{ transform: `translateY(${bgPosition}px)`, bottom: 0 }}
      >
         {[0, 100, 200, 300, 400].map(h => (
           <div key={h} className="absolute w-full border-t border-white/10 text-white/30 text-xs p-1" style={{ bottom: h }}>
             {h}m
           </div>
         ))}
      </div>

      {/* Ground */}
      <div 
        className="absolute bottom-0 w-full h-12 bg-gradient-to-t from-green-900/50 to-transparent border-t border-green-500/30 flex items-end justify-center"
        style={{ transform: `translateY(${Math.max(0, bgPosition)}px)` }} // Ground moves down out of view
      >
        <div className="text-xs text-green-500/50 mb-2 tracking-[1em]">LANDING ZONE</div>
      </div>

      {/* Rocket Container */}
      <div 
        className="absolute left-1/2 -translate-x-1/2 transition-transform duration-75 ease-linear will-change-transform"
        style={{ 
          bottom: `${visualBottom}px`,
          transform: `translateX(-50%) rotate(${isCrashed ? 90 : 0}deg)` 
        }}
      >
        {/* Rocket Body */}
        <div className="relative w-12 h-40">
          {/* Fins */}
          <div className="absolute bottom-0 -left-4 w-4 h-12 bg-gray-400 skew-y-[30deg] rounded-bl-md border border-gray-600"></div>
          <div className="absolute bottom-0 -right-4 w-4 h-12 bg-gray-400 -skew-y-[30deg] rounded-br-md border border-gray-600"></div>

          {/* Main Body */}
          <div className="absolute inset-0 bg-gradient-to-r from-gray-300 via-white to-gray-300 rounded-t-[50%] rounded-b-md border border-gray-400 shadow-xl flex flex-col items-center justify-end overflow-hidden">
             <div className="absolute top-10 w-full border-t border-gray-300/50"></div>
             <div className="mb-4 text-[8px] font-bold text-gray-800 rotate-90 origin-center opacity-70 tracking-widest">ORBIT-X</div>
             
             {/* Grid fins (deployed if descent) */}
             {(status === MissionStatus.DESCENT || status === MissionStatus.LANDING_BURN) && !isCrashed && (
               <>
                 <div className="absolute top-8 -left-2 w-3 h-4 bg-gray-800 border border-gray-600 skew-y-12"></div>
                 <div className="absolute top-8 -right-2 w-3 h-4 bg-gray-800 border border-gray-600 -skew-y-12"></div>
               </>
             )}
          </div>
          
          {/* Engine Nozzle */}
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-4 bg-gray-800 rounded-b-lg"></div>

          {/* Flame */}
          {isEngineOn && !isCrashed && (
            <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-8 h-20 origin-top animate-thrust">
               <div className="w-full h-full bg-gradient-to-b from-orange-300 via-orange-500 to-transparent blur-sm rounded-b-full opacity-80"></div>
               <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4 h-12 bg-blue-200 blur-sm rounded-b-full mix-blend-screen"></div>
            </div>
          )}
          
          {/* Explosion if crashed */}
          {isCrashed && (
             <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-orange-500 rounded-full blur-xl opacity-70 animate-pulse"></div>
          )}
        </div>
      </div>
      
      {/* HUD Overlay */}
      <div className="absolute top-4 right-4 text-right font-mono text-xs space-y-1 text-space-accent">
        <div>ALT: {altitude.toFixed(1)} m</div>
        <div>VEL: {velocity.toFixed(1)} m/s</div>
        <div className={status === MissionStatus.LANDED ? 'text-green-400' : status === MissionStatus.CRASHED ? 'text-red-500' : 'text-yellow-500'}>
            STS: {status}
        </div>
      </div>
    </div>
  );
};
