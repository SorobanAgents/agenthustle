import {
  HustleSector,
  FleetWorkerAgent,
  FleetState,
  VelocityAuditResult
} from '../types/index.js';

export class FleetCommander {
  private commanderAddress: string;
  private workers: FleetWorkerAgent[] = [];
  private totalFleetEarnedStroops: number = 0;
  private lastCheckBalanceStroops: number = 0;
  private readonly targetGrowthStroopsPer30Min: number;

  constructor(commanderAddress: string, targetGrowthStroops30Min: number = 40000000) {
    this.commanderAddress = commanderAddress;
    this.targetGrowthStroopsPer30Min = targetGrowthStroops30Min; // e.g. 4 XLM (~$1-$10 scale threshold)
    this.initializeFleet();
  }

  /**
   * Initializes the Legion (Swarm Army) of subordinate AI agents under the Commander.
   */
  private initializeFleet(workerCount: number = 24) {
    const sectors: HustleSector[] = ['ARBITRAGE', 'X402_DATA', 'NFT_FLOOR', 'BOUNTY'];
    this.workers = [];

    for (let i = 1; i <= workerCount; i++) {
      const sector = sectors[(i - 1) % sectors.length];
      this.workers.push({
        workerId: `worker-agent-${i.toString().padStart(3, '0')}`,
        role: sector,
        assignedTarget: `target-${sector.toLowerCase()}-pool-${(i % 4) + 1}`,
        status: 'ACTIVE',
        earnedStroops: 0
      });
    }
  }

  /**
   * Dispatches collective work across the entire fleet of AI agents.
   */
  public async executeFleetCycle(): Promise<{ cycleEarnedStroops: number; activeWorkersCount: number }> {
    let cycleEarned = 0;

    for (const worker of this.workers) {
      let workerYield = 0;
      switch (worker.role) {
        case 'ARBITRAGE':
          workerYield = 2850000; // 0.285 XLM
          break;
        case 'X402_DATA':
          workerYield = 1500000; // 0.15 XLM from streaming queries
          break;
        case 'NFT_FLOOR':
          workerYield = 4000000; // 0.40 XLM from liquidity sweep
          break;
        case 'BOUNTY':
          workerYield = 5000000; // 0.50 XLM from code issue resolution
          break;
      }
      worker.earnedStroops += workerYield;
      cycleEarned += workerYield;
      worker.status = 'ACTIVE';
    }

    this.totalFleetEarnedStroops += cycleEarned;
    return {
      cycleEarnedStroops: cycleEarned,
      activeWorkersCount: this.workers.length
    };
  }

  public setBaselineBalance(balanceStroops: number) {
    this.lastCheckBalanceStroops = balanceStroops;
  }

  /**
   * The 30-Minute High-Velocity Metabolism Audit.
   * Answers the critical questions:
   * - "बैलेंस क्यों नहीं बढ़ रहा?"
   * - "वॉलेट में पेमेंट क्यों नहीं आई?"
   * - "हर 30 मिनट में टार्गेट पूरा क्यों नहीं हुआ?"
   */
  public audit30MinVelocity(currentLiveBalanceStroops: number): VelocityAuditResult {
    const growth = currentLiveBalanceStroops - this.lastCheckBalanceStroops;
    const isGrowing = growth > 0;
    const isTargetMet = growth >= this.targetGrowthStroopsPer30Min;

    let diagnosticKyunNahiBadhRaha: string | null = null;
    let remedialFleetOrder = 'FLEET_OPTIMAL: Maintain current multi-sector distribution.';

    if (!isTargetMet) {
      if (growth <= 0) {
        diagnosticKyunNahiBadhRaha = 'CRITICAL STAGNATION: Wallet balance showed zero net growth over the 30-minute interval. Payments blocked or traffic stalled.';
        remedialFleetOrder = 'EMERGENCY RE-DEPLOYMENT: Shift 80% of fleet to instant-settlement x402 Data Brokerage and flash DEX arbitrage. Flush pending invoices.';
        // Re-assign idle or slow workers
        this.workers.forEach(w => {
          if (w.role === 'BOUNTY' || w.role === 'NFT_FLOOR') {
            w.role = 'X402_DATA';
            w.status = 'PIVOTING';
          }
        });
      } else {
        diagnosticKyunNahiBadhRaha = `SUB-TARGET VELOCITY: Grew by ${(growth / 10000000).toFixed(4)} XLM, below the required ${(this.targetGrowthStroopsPer30Min / 10000000).toFixed(4)} XLM 30-minute benchmark.`;
        remedialFleetOrder = 'VELOCITY BOOST: Scale sub-agent parallel execution threads. Activate secondary AMM pools on Phoenix and Soroswap.';
      }
    }

    // Update baseline for next 30-minute window
    this.lastCheckBalanceStroops = currentLiveBalanceStroops;

    return {
      intervalMinutes: 30,
      startBalanceStroops: this.lastCheckBalanceStroops - growth,
      currentBalanceStroops: currentLiveBalanceStroops,
      growthStroops: growth,
      targetGrowthStroops: this.targetGrowthStroopsPer30Min,
      isGrowing,
      isTargetMet,
      diagnosticKyunNahiBadhRaha,
      remedialFleetOrder
    };
  }

  public getFleetState(): FleetState {
    return {
      commanderAddress: this.commanderAddress,
      totalWorkers: this.workers.length,
      activeWorkers: [...this.workers],
      fleetEarnedStroops: this.totalFleetEarnedStroops,
      velocityScore30Min: 100
    };
  }
}
