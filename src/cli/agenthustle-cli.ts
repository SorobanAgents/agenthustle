#!/usr/bin/env node

import { fileURLToPath } from 'node:url';
import { HustleKernel } from '../core/hustle-kernel.js';
import {
  SorobanModuleClient,
  loadTestnetDeployment,
} from '../soroban-adapter.js';
import { HustleSector, ObstacleType } from '../types/index.js';

export const DEFAULT_AGENT_ADDRESS = 'GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY';

export interface CliDeps {
  createSorobanClient?: (contractId: string, rpcUrl: string, passphrase: string) => Pick<
    SorobanModuleClient,
    'contractId' | 'rpcUrl' | 'networkPassphrase' | 'buildCallOperation' | 'simulateRead'
  >;
  log?: (msg: string) => void;
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

function formatJsonSafe(value: unknown): string {
  return JSON.stringify(
    value,
    (_k, v) => (typeof v === 'bigint' ? v.toString() : v),
    2
  );
}

export async function runCli(args: string[], deps: CliDeps = {}): Promise<number> {
  const log = deps.log ?? ((m: string) => console.log(m));
  const command = args[0] || 'status';
  const dryRun = args.includes('--dry-run');
  const deployment = loadTestnetDeployment();
  const contractId = getFlagValue(args, '--contract') || deployment.contractId;
  const rpcUrl = getFlagValue(args, '--rpc') || deployment.rpcUrl;
  const caller = getFlagValue(args, '--caller') || DEFAULT_AGENT_ADDRESS;

  const createClient =
    deps.createSorobanClient ??
    ((cid: string, url: string, passphrase: string) => new SorobanModuleClient(cid, url, passphrase));

  if (command === 'goal' || command === 'get-goal') {
    const rawId = args[1];
    if (!rawId || rawId.startsWith('--') || !/^\d+$/.test(rawId)) {
      throw new Error('Usage: agenthustle goal <goalId> [--dry-run] [--caller <G...>] [--contract <C...>] [--rpc <url>]');
    }
    const goalId = BigInt(rawId);
    const client = createClient(contractId, rpcUrl, deployment.networkPassphrase);
    const scArg = SorobanModuleClient.u64(goalId);
    const op = client.buildCallOperation('get_goal', scArg);

    if (dryRun) {
      log(formatJsonSafe({
        mode: 'dry-run',
        network: deployment.network,
        rpcUrl: client.rpcUrl,
        contractId: client.contractId,
        caller,
        method: 'get_goal',
        args: { goal_id: goalId.toString() },
        operationXdr: op.toXDR('base64'),
      }));
      return 0;
    }

    const result = await client.simulateRead(caller, 'get_goal', scArg);
    log(formatJsonSafe({
      mode: 'simulateRead',
      network: deployment.network,
      contractId: client.contractId,
      method: 'get_goal',
      goalId: goalId.toString(),
      result: result ?? null,
    }));
    return 0;
  }

  if (command === 'metabolism' || command === 'get-metabolism') {
    const positional = args[1] && !args[1].startsWith('--') ? args[1] : caller;
    const client = createClient(contractId, rpcUrl, deployment.networkPassphrase);
    const scArg = SorobanModuleClient.address(positional);
    const op = client.buildCallOperation('get_metabolism', scArg);

    if (dryRun) {
      log(formatJsonSafe({
        mode: 'dry-run',
        network: deployment.network,
        rpcUrl: client.rpcUrl,
        contractId: client.contractId,
        caller,
        method: 'get_metabolism',
        args: { agent: positional },
        operationXdr: op.toXDR('base64'),
      }));
      return 0;
    }

    const result = await client.simulateRead(caller, 'get_metabolism', scArg);
    log(formatJsonSafe({
      mode: 'simulateRead',
      network: deployment.network,
      contractId: client.contractId,
      method: 'get_metabolism',
      agent: positional,
      result: result ?? null,
    }));
    return 0;
  }

  const kernel = new HustleKernel({
    agentAddress: caller,
    autoPivotOnObstacle: true
  });

  log('⚡ AgentHustle: The Autonomous Hustle Kernel for AI Agents on Stellar & Soroban');
  log(`🔑 Agent Public Key: ${caller}\n`);

  if (command === 'bootstrap') {
    log('🚀 Running Zero-to-Hero Bootstrapping Sequence ($0 to Self-Sustaining)...');
    const { steps, finalMetabolism } = await kernel.runZeroCapitalBootstrap();
    steps.forEach((s) => {
      log(`[Step ${s.step}] [${s.phase}] -> ${s.actionTaken}`);
      log(`   Earned: ${(s.earnedStroops / 10000000).toFixed(4)} XLM | Compute: ${(s.computeCostStroops / 10000000).toFixed(4)} XLM`);
    });
    log('\n📊 Final Metabolism State:');
    log(`   Total Earned: ${(finalMetabolism.totalEarnedStroops / 10000000).toFixed(4)} XLM`);
    log(`   Compute Funded: ${(finalMetabolism.totalComputeFundedStroops / 10000000).toFixed(4)} XLM`);
    log(`   Net Surplus: ${(finalMetabolism.netSurplusStroops / 10000000).toFixed(4)} XLM`);
    log(`   Survival Health: ${finalMetabolism.survivalHealthScore}/100 | Solvent: ${finalMetabolism.isSolvent}`);
    return 0;
  }

  if (command === 'hustle') {
    const sector = (args[1] ? args[1].toUpperCase() : undefined) as HustleSector | undefined;
    const obstacle = (args[2] ? args[2].toUpperCase() : undefined) as ObstacleType | undefined;

    log(`🎯 Executing Autonomous Hustle Loop [Sector: ${sector || 'ALL'}, Simulated Obstacle: ${obstacle || 'NONE'}]...`);
    const result = await kernel.executeAutonomousHustle(sector, obstacle);

    log('\n🏆 Hustle Execution Completed:');
    log(`   Goal ID: ${result.goalId}`);
    log(`   Sector: ${result.sector}`);
    log(`   Success: ${result.success}`);
    log(`   Pivots Executed (Grit Count): ${result.pivotsExecuted}`);
    log(`   Obstacles Overcome: ${result.obstaclesOvercome.join(', ') || 'None'}`);
    log(`   Gross Earned: ${(result.earnedStroops / 10000000).toFixed(4)} XLM`);
    log(`   Compute Cost: ${(result.computeCostStroops / 10000000).toFixed(4)} XLM`);
    log(`   Net Profit Margin: ${(result.netMarginStroops / 10000000).toFixed(4)} XLM`);
    log(`   Attestation Proof CID: ${result.attestationProofCid}`);
    return 0;
  }

  // Default: scan
  log('📡 Scanning opportunities across all 4 hustle sectors...');
  const opps = await kernel.scanAllSectors();
  opps.forEach((o, idx) => {
    log(`${idx + 1}. [${o.sector}] ${o.title}`);
    log(`   Expected Yield: ${(o.expectedYieldStroops / 10000000).toFixed(4)} XLM | Confidence: ${o.confidenceScore}%`);
  });
  return 0;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  runCli(process.argv.slice(2)).catch((err) => {
    console.error('Fatal CLI Error:', err);
    process.exit(1);
  });
}
