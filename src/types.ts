export type CommuteTransitMode =
  | 'walk'
  | 'mtr'
  | 'lrt'
  | 'tram'
  | 'bus'
  | 'minibus'
  | 'taxi'
  | 'ferry';

export type BusOperator = 'kmb' | 'ctb';
export type MtrDirectionPref = 'all' | 'UP' | 'DOWN';
export type BusBoundPref = 'outbound' | 'inbound';
export type TramDirectionPref = 'eastbound' | 'westbound' | 'happyvalley';

export interface CommuteLeg {
  id: string;
  mode: CommuteTransitMode;
  lineName: string;
  boardStop: string;
  alightStop: string;
  rideMinutes: number;
  headwayMinutes: number;
  mtrLine?: string;
  mtrStation?: string;
  mtrAlightStation?: string;
  mtrDirection?: MtrDirectionPref;
  lrtRoute?: string;
  lrtBoardId?: string;
  lrtAlightId?: string;
  tramDirection?: TramDirectionPref;
  tramBoardId?: string;
  tramAlightId?: string;
  busOperator?: BusOperator;
  busRoute?: string;
  busBound?: BusBoundPref;
  busServiceType?: string;
  busStopId?: string;
  busStopName?: string;
  directionDest?: string;
}

export interface VerifiedLocationInfo {
  name: string;
  district?: string;
  lat?: number;
  lng?: number;
  verified: boolean;
}

export interface UpcomingDepartureCapsule {
  hm: string;
  minutesAway: number;
  isImmediate?: boolean;
  platform?: string;
  destLabel?: string;
  remark?: string;
  isLiveApi?: boolean;
  isDelay?: boolean;
  /** Real ISO timestamp from ETA API for wall-clock countdown recalculation */
  etaIso?: string;
}
