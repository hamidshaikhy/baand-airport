import type { Size } from '../airport.ts';

/** All times are minutes after midnight, so 17:30 is 1050. */
export interface Flight {
  id: string;
  airline: number;
  /** Flight numbers of the arriving and the departing leg. */
  arr: string;
  dep: string;
  from: number;
  to: number;
  size: Size;
  /** Scheduled on-block and off-block. `null` means the aircraft was, or stays, parked overnight. */
  sta: number | null;
  std: number | null;
  pax: number;
  gate: string;
  /** Delay on the way here, and the minute at which the tower learns about it. */
  late: number;
  lateKnown: number;
}

/** Everything a person (or the weather) did. The whole day is rebuilt from this list. */
export type Entry = { /** Everything done in one go shares a number, so undo takes back exactly that. */ b?: number } & (
  | { t: number; k: 'move'; f: string; g: string }
  | { t: number; k: 'fog'; until: number }
  | { t: number; k: 'clear' }
  | { t: number; k: 'close'; g: string; until: number }
);

export type Runway = 1 | -1; // north, south

/** What happens to one aircraft, minute by minute. Missing values have not happened within the day. */
export interface Track {
  id: string;
  gate: string;
  runway: Runway;
  /** Touchdown, start of the taxi to the gate, on blocks. */
  down: number;
  dock: number;
  on: number;
  /** Holding bay slot, or -1 when it went straight to the gate. */
  bay: number;
  /** When it would have reached the gate had the gate been free. */
  want: number;
  wait: number;
  /** Doors closed, pushback, taxi, take-off roll. */
  ready: number;
  push: number;
  roll: number;
  hold: number;
  off: number;
  /** Aircraft directly ahead in the departure queue. */
  ahead: string | null;
  /** Flight that keeps the gate busy while this one waits. */
  blocker: string | null;
}

export interface Day { flights: Flight[]; byId: Map<string, Flight> }

export interface Outcome {
  tracks: Map<string, Track>;
  /** Flights that have to wait for their gate, soonest first. */
  conflicts: string[];
}
