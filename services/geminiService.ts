import { GoogleGenAI } from "@google/genai";
import { PhysicsState, MissionStatus } from "../types";

const systemInstruction = `
You are "Flight Director AI", the witty, professional, and slightly sarcastic mission control voice for the OrbitX Rocket program. 
Your job is to provide brief, real-time commentary on rocket launch simulations.

Personality:
- Professional but relatable, like a cool SpaceX engineer.
- Use technical terms correctly (Max Q, Apogee, T-minus, Suicide Burn, Lithobraking).
- If the rocket crashes, be sympathetically sarcastic (e.g., "Rapid Unscheduled Disassembly detected.").
- If the rocket lands, be ecstatic but check the landing velocity.

Constraints:
- Keep responses short (under 2 sentences).
- Focus on the specific telemetry data provided.
`;

export const generateMissionCommentary = async (
  state: PhysicsState,
  event: string
): Promise<string> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      return "Mission Control offline: Check API Key.";
    }

    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `
      Event: ${event}
      Telemetry:
      - Altitude: ${state.altitude.toFixed(1)} m
      - Velocity: ${state.velocity.toFixed(1)} m/s
      - Fuel Remaining: ${state.fuel.toFixed(1)} kg
      - Status: ${state.status}
      
      Give me a status update for the broadcast.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.8,
      }
    });

    return response.text || "Communication interference...";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Signal lost with Mission Control.";
  }
};

export const analyzeLanding = async (
  finalState: PhysicsState,
  config: { fuelStart: number }
): Promise<string> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) return "Telemetry analysis unavailable.";

    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `
      The mission has ended. Analyze the landing performance.
      Result: ${finalState.status}
      Final Velocity: ${finalState.velocity.toFixed(2)} m/s (Target: < 5 m/s)
      Fuel Left: ${((finalState.fuel / config.fuelStart) * 100).toFixed(1)}%
      Max Altitude reached: ${finalState.altitude.toFixed(0)} m (during flight, not current)
      
      Provide a brief post-mission report card. Grade the landing A-F.
    `;

     const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    return response.text || "Analysis failed.";
  } catch (e) {
    return "Data corruption in black box.";
  }
};
