export enum MissionStatus {
  IDLE = 'IDLE',
  COUNTDOWN = 'COUNTDOWN',
  ASCENT = 'ASCENT',
  APOGEE = 'APOGEE',
  DESCENT = 'DESCENT',
  LANDING_BURN = 'LANDING_BURN',
  LANDED = 'LANDED',
  CRASHED = 'CRASHED',
}

export interface FlightData {
  time: number;
  altitude: number;
  velocity: number;
  fuel: number;
  thrust: number;
}

export interface RocketConfig {
  fuelMass: number; // kg
  payloadMass: number; // kg
  dryMass: number; // kg
  maxThrust: number; // Newtons
}

export interface PhysicsState {
  altitude: number; // meters
  velocity: number; // m/s
  fuel: number; // kg
  status: MissionStatus;
  timeElapsed: number;
}

export interface MissionLogEntry {
  id: string;
  sender: 'SYSTEM' | 'AI_MC' | 'USER';
  message: string;
  timestamp: number;
}
