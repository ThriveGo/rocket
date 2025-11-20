import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Rocket, Play, RotateCcw, AlertTriangle, Settings } from 'lucide-react';
import { MissionStatus, PhysicsState, FlightData, RocketConfig, MissionLogEntry } from './types';
import { RocketVisual } from './components/RocketVisual';
import { TelemetryCharts } from './components/TelemetryCharts';
import { MissionLog } from './components/MissionLog';
import { generateMissionCommentary, analyzeLanding } from './services/geminiService';

// Physics Constants
const GRAVITY = 9.81; // m/s^2
const TIME_STEP = 0.016; // ~60fps (seconds)

export default function App() {
  // --- State ---
  const [status, setStatus] = useState<MissionStatus>(MissionStatus.IDLE);
  const [flightData, setFlightData] = useState<FlightData[]>([]);
  const [logs, setLogs] = useState<MissionLogEntry[]>([
    { id: 'init', sender: 'SYSTEM', message: 'System initialized. Awaiting launch config.', timestamp: 0 }
  ]);
  
  // Configuration
  const [config, setConfig] = useState<RocketConfig>({
    dryMass: 2000,
    fuelMass: 15000,
    payloadMass: 1000,
    maxThrust: 350000, // Newtons
  });
  
  const [targetApogee, setTargetApogee] = useState(1200); // Meters

  // --- Refs for Physics Loop (Mutable for performance) ---
  const physicsRef = useRef<PhysicsState>({
    altitude: 0,
    velocity: 0,
    fuel: 15000,
    status: MissionStatus.IDLE,
    timeElapsed: 0
  });
  
  const requestRef = useRef<number>(0);
  const lastLogTimeRef = useRef<number>(0);
  const thrustLevelRef = useRef<number>(0); // 0 to 1

  // --- Logging Helper ---
  const addLog = useCallback((sender: 'SYSTEM' | 'AI_MC', message: string) => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      sender,
      message,
      timestamp: physicsRef.current.timeElapsed
    }]);
  }, []);

  // --- AI Commentary Trigger ---
  const triggerCommentary = useCallback(async (event: string) => {
    const text = await generateMissionCommentary(physicsRef.current, event);
    addLog('AI_MC', text);
  }, [addLog]);

  // --- Physics Engine ---
  const updatePhysics = useCallback(() => {
    const state = physicsRef.current;
    
    if (state.status === MissionStatus.LANDED || state.status === MissionStatus.CRASHED || state.status === MissionStatus.IDLE) {
        return; // Stop loop
    }

    // 1. Calculate Mass
    const currentMass = config.dryMass + state.fuel + config.payloadMass;

    // 2. Flight Computer Logic (The "Auto-Pilot")
    let throttle = 0;
    
    if (state.status === MissionStatus.ASCENT) {
      throttle = 1.0;
      // Cutoff logic
      if (state.altitude >= targetApogee * 0.9 || state.fuel <= 1000) {
        // Simple transition to coast
        state.status = MissionStatus.APOGEE; // Temporary state change marker
      }
    } else if (state.status === MissionStatus.DESCENT) {
      throttle = 0;
      // Suicide Burn Logic
      // Calculate required stopping distance: d = v^2 / (2 * max_accel)
      // max_accel = (MaxThrust / Mass) - Gravity
      const maxAccel = (config.maxThrust / currentMass) - GRAVITY;
      const stoppingDist = (state.velocity * state.velocity) / (2 * maxAccel);
      
      // Safety margin of 1.1x
      if (state.altitude <= stoppingDist * 1.1 && state.velocity < -5) {
         state.status = MissionStatus.LANDING_BURN;
      }
    } else if (state.status === MissionStatus.LANDING_BURN) {
      // PID-ish logic for landing
      // Target velocity scales with altitude (sqrt curve)
      const targetV = -1 * Math.sqrt(2 * 1.0 * state.altitude); // Soft landing curve
      const error = targetV - state.velocity;
      
      // Proportional gain
      const kp = 0.2;
      throttle = 0.8 + (error * kp); // Base hover throttle + correction
      
      // Clamp throttle
      throttle = Math.max(0, Math.min(1, throttle));
      
      if (state.fuel <= 0) throttle = 0;
    }

    thrustLevelRef.current = throttle;

    // 3. Physics Integration
    // Forces
    const thrustForce = throttle * config.maxThrust;
    const gravityForce = currentMass * GRAVITY;
    // Simple Drag: Fd = 0.5 * rho * v^2 * Cd * A. Simplified k * v^2
    const dragCoeff = 0.1; 
    const dragForce = dragCoeff * state.velocity * Math.abs(state.velocity); 
    
    const netForce = thrustForce - gravityForce - dragForce;
    const acceleration = netForce / currentMass;

    // Euler Integration
    state.velocity += acceleration * TIME_STEP;
    state.altitude += state.velocity * TIME_STEP;
    
    // Fuel Consumption (Mass flow rate = Thrust / (Isp * g0)) - Simplified linear
    // Say max thrust burns 50kg/s
    const fuelBurnRate = 50; // kg/s at max thrust
    const burnedFuel = throttle * fuelBurnRate * TIME_STEP;
    state.fuel = Math.max(0, state.fuel - burnedFuel);

    state.timeElapsed += TIME_STEP;

    // 4. State Transitions & Boundary Checks
    
    // Ground collision
    if (state.altitude <= 0) {
      state.altitude = 0;
      if (Math.abs(state.velocity) < 10) { // Tolerable landing speed
        state.status = MissionStatus.LANDED;
        triggerCommentary('Touchdown confirmed.');
        analyzeLanding(state, { fuelStart: config.fuelMass }).then(res => addLog('AI_MC', res));
      } else {
        state.status = MissionStatus.CRASHED;
        triggerCommentary('Crash detected.');
        addLog('SYSTEM', `Impact Velocity: ${state.velocity.toFixed(1)} m/s`);
      }
      state.velocity = 0;
      thrustLevelRef.current = 0;
    }

    // Update React State periodically for UI (not every frame to save React overhead)
    if (state.timeElapsed - lastLogTimeRef.current > 0.1) {
       setStatus(state.status);
       setFlightData(prev => {
         const newData = [...prev, {
           time: state.timeElapsed,
           altitude: state.altitude,
           velocity: state.velocity,
           fuel: state.fuel,
           thrust: thrustLevelRef.current * 100
         }];
         return newData.slice(-200); // Keep max 200 points
       });
       lastLogTimeRef.current = state.timeElapsed;
    }

    // Transition handling from Physics to Status text
    if (state.status === MissionStatus.APOGEE) {
       // Just switched from ascent
       if (state.velocity < 0) {
         state.status = MissionStatus.DESCENT;
         triggerCommentary('Apogee reached. Beginning descent.');
       }
    }
    
    // Continue Loop
    if (state.status !== MissionStatus.LANDED && state.status !== MissionStatus.CRASHED) {
        requestRef.current = requestAnimationFrame(updatePhysics);
    } else {
        // Final update to ensure UI catches the end state
        setStatus(state.status);
    }

  }, [config, targetApogee, addLog, triggerCommentary]);

  // --- Controls ---
  const handleLaunch = () => {
    if (status !== MissionStatus.IDLE) return;
    
    // Reset Physics State
    physicsRef.current = {
      altitude: 0,
      velocity: 0,
      fuel: config.fuelMass,
      status: MissionStatus.ASCENT,
      timeElapsed: 0
    };
    lastLogTimeRef.current = 0;
    setFlightData([]);
    setStatus(MissionStatus.ASCENT);
    
    addLog('SYSTEM', 'Launch sequence initiated.');
    triggerCommentary('Liftoff started.');
    
    requestRef.current = requestAnimationFrame(updatePhysics);
  };

  const handleAbort = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    physicsRef.current.fuel = 0; // Cut engines
    thrustLevelRef.current = 0;
    physicsRef.current.status = MissionStatus.DESCENT; // Freefall
    setStatus(MissionStatus.DESCENT);
    addLog('SYSTEM', 'MANUAL ABORT TRIGGERED. ENGINES CUT.');
    triggerCommentary('Emergency abort initiated.');
    requestRef.current = requestAnimationFrame(updatePhysics);
  };

  const handleReset = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    setStatus(MissionStatus.IDLE);
    setFlightData([]);
    setLogs([{ id: 'reset', sender: 'SYSTEM', message: 'Simulation reset. Ready for config.', timestamp: 0 }]);
    physicsRef.current = {
        altitude: 0,
        velocity: 0,
        fuel: config.fuelMass,
        status: MissionStatus.IDLE,
        timeElapsed: 0
    };
  };

  return (
    <div className="flex flex-col h-screen bg-space-900 text-gray-100 font-sans selection:bg-space-accent selection:text-white">
      
      {/* Header */}
      <header className="h-16 border-b border-space-700 bg-space-800/80 backdrop-blur-md flex items-center px-6 justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-space-accent rounded-lg">
            <Rocket className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">ORBIT<span className="text-space-accent">X</span> SIMULATOR</h1>
            <div className="text-xs text-gray-400 font-mono tracking-widest">AUTONOMOUS LANDING SYSTEM V2.5</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
           <div className="text-right">
              <div className="text-xs text-gray-500 font-mono">STATUS</div>
              <div className={`font-bold font-mono ${status === 'LANDED' ? 'text-green-500' : status === 'CRASHED' ? 'text-red-500' : 'text-blue-400'}`}>
                {status}
              </div>
           </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Left: Simulation Viewport */}
        <section className="w-1/2 lg:w-7/12 relative border-r border-space-700 bg-black">
          <RocketVisual 
            altitude={physicsRef.current.altitude} 
            velocity={physicsRef.current.velocity} 
            status={status}
            thrustLevel={thrustLevelRef.current}
          />
          
          {/* Quick Controls Overlay */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4">
            {status === MissionStatus.IDLE && (
               <button 
                 onClick={handleLaunch}
                 className="flex items-center gap-2 px-8 py-3 bg-space-accent hover:bg-blue-600 text-white font-bold rounded-full shadow-lg shadow-blue-500/20 transition-all transform hover:scale-105"
               >
                 <Play size={20} fill="currentColor" /> LAUNCH
               </button>
            )}
            
            {(status !== MissionStatus.IDLE && status !== MissionStatus.LANDED && status !== MissionStatus.CRASHED) && (
               <button 
                 onClick={handleAbort}
                 className="flex items-center gap-2 px-6 py-3 bg-space-danger/90 hover:bg-red-600 text-white font-bold rounded-full shadow-lg shadow-red-500/20 backdrop-blur-sm transition-all"
               >
                 <AlertTriangle size={20} /> ABORT
               </button>
            )}
            
            {(status === MissionStatus.LANDED || status === MissionStatus.CRASHED) && (
               <button 
                 onClick={handleReset}
                 className="flex items-center gap-2 px-6 py-3 bg-space-700 hover:bg-space-600 text-white font-bold rounded-full shadow-lg border border-space-600 transition-all"
               >
                 <RotateCcw size={20} /> RESET MISSION
               </button>
            )}
          </div>
        </section>

        {/* Right: Telemetry & Controls */}
        <section className="w-1/2 lg:w-5/12 flex flex-col bg-space-900">
          
          {/* Top: Config & Telemetry */}
          <div className="p-6 space-y-6 border-b border-space-700 overflow-y-auto">
            
            {/* Config Panel */}
            <div className="bg-space-800 rounded-xl p-4 border border-space-700">
               <div className="flex items-center gap-2 mb-4 text-space-accent">
                 <Settings size={18} />
                 <h3 className="font-bold text-sm tracking-wide">FLIGHT CONFIGURATION</h3>
               </div>
               
               <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-gray-400 font-mono">FUEL MASS (KG)</label>
                    <input 
                      type="range" min="5000" max="25000" step="1000"
                      value={config.fuelMass}
                      onChange={(e) => setConfig({...config, fuelMass: Number(e.target.value)})}
                      disabled={status !== MissionStatus.IDLE}
                      className="w-full accent-space-accent h-2 bg-space-900 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="text-right text-sm font-mono text-white">{config.fuelMass.toLocaleString()} kg</div>
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-xs text-gray-400 font-mono">TARGET APOGEE (M)</label>
                    <input 
                      type="range" min="500" max="3000" step="100"
                      value={targetApogee}
                      onChange={(e) => setTargetApogee(Number(e.target.value))}
                      disabled={status !== MissionStatus.IDLE}
                      className="w-full accent-space-accent h-2 bg-space-900 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="text-right text-sm font-mono text-white">{targetApogee.toLocaleString()} m</div>
                  </div>
               </div>
            </div>

            {/* Real-time Charts */}
            <TelemetryCharts data={flightData} />
          </div>

          {/* Bottom: Mission Control Chat */}
          <div className="flex-1 p-6 bg-space-900 min-h-0">
            <MissionLog logs={logs} />
          </div>
          
        </section>
      </main>
    </div>
  );
}