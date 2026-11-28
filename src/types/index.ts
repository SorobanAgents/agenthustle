export type HustleSector = 'ARBITRAGE' | 'NFT_FLOOR' | 'X402_DATA' | 'BOUNTY';

export type HustleStatus = 'ACTIVE' | 'COMPLETED' | 'PIVOTED' | 'FAILED';

export type ObstacleType =
  | 'ANTI_BOT_403'
  | 'PAYWALL_402'
  | 'DOM_MUTATED'
  | 'RATE_LIMITED_429'
  | 'LIQUIDITY_DRY'
  | 'SYNTAX_OR_API_CHANGED';

export type PivotStrategy =
  | 'AGENTPASS_ZKP'
  | 'X402_STREAMING'
  | 'DYNAMIC_CODE_SYNTH'
  | 'HIVE_REFLEX_DISCOVERY'
  | 'MULTI_POOL_REPATH';

export interface HustleOpportunity {
  id: string;
  sector: HustleSector;
  title: string;
  description: string;
  expectedYieldStroops: number;
  minCapitalRequiredStroops: number;
  confidenceScore: number; // 0 - 100
  targetEndpointOrAsset: string;
  payload: Record<string, unknown>;
}

export interface ObstacleDiagnosis {
  detectedObstacle: ObstacleType;
  rootCause: string;
  alternativeHypotheses: string[];
  recommendedPivot: PivotStrategy;
  requiresMicroCapital: boolean;
  capitalCostStroops: number;
}

export interface HustleExecutionResult {
  goalId: string;
  sector: HustleSector;
  success: boolean;
  pivotsExecuted: number;
  obstaclesOvercome: ObstacleType[];
  earnedStroops: number;
  computeCostStroops: number;
  netMarginStroops: number;
  attestationProofCid: string;
  txHash?: string;
  ledgerSequence?: number;
}

export interface AgentMetabolism {
  agentAddress: string;
  totalEarnedStroops: number;
  totalComputeFundedStroops: number;
  netSurplusStroops: number;
  survivalHealthScore: number; // 0 - 100
  isSolvent: boolean;
  consecutiveSuccessfulHustles: number;
  activeSector: HustleSector;
  checkIntervalMinutes: number; // 30 mins
  targetGrowthStroopsPerInterval: number; // Velocity threshold
  lastVelocityCheckTimestamp: number;
}

export interface VelocityAuditResult {
  intervalMinutes: number; // 30
  startBalanceStroops: number;
  currentBalanceStroops: number;
  growthStroops: number;
  targetGrowthStroops: number;
  isGrowing: boolean;
  isTargetMet: boolean;
  diagnosticKyunNahiBadhRaha: string | null;
  remedialFleetOrder: string;
}

export interface FleetWorkerAgent {
  workerId: string;
  role: HustleSector;
  assignedTarget: string;
  status: 'ACTIVE' | 'PIVOTING' | 'SETTLING';
  earnedStroops: number;
}

export interface FleetState {
  commanderAddress: string;
  totalWorkers: number;
  activeWorkers: FleetWorkerAgent[];
  fleetEarnedStroops: number;
  velocityScore30Min: number; // 0 - 100
}
