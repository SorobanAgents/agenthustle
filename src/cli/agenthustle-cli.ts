#!/usr/bin/env node

import { HustleKernel } from '../core/hustle-kernel.js';
import { HustleSector, ObstacleType } from '../types/index.js';

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'status';

  const defaultAgent = 'GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY';
  const kernel = new HustleKernel({
    agentAddress: defaultAgent,
    autoPivotOnObstacle: true
  });

  console.log('⚡ AgentHustle: The Autonomous Hustle Kernel for AI Agents on Stellar & Soroban');
  console.log(`🔑 Agent Public Key: ${defaultAgent}\n`);

  if (command === 'bootstrap') {
    console.log('🚀 Running Zero-to-Hero Bootstrapping Sequence ($0 to Self-Sustaining)...');
    const { steps, finalMetabolism } = await kernel.runZeroCapitalBootstrap();
    steps.forEach((s) => {
      console.log(`[Step ${s.step}] [${s.phase}] -> ${s.actionTaken}`);
      console.log(`   Earned: ${(s.earnedStroops / 10000000).toFixed(4)} XLM | Compute: ${(s.computeCostStroops / 10000000).toFixed(4)} XLM`);
    });
    console.log('\n📊 Final Metabolism State:');
    console.log(`   Total Earned: ${(finalMetabolism.totalEarnedStroops / 10000000).toFixed(4)} XLM`);
    console.log(`   Compute Funded: ${(finalMetabolism.totalComputeFundedStroops / 10000000).toFixed(4)} XLM`);
    console.log(`   Net Surplus: ${(finalMetabolism.netSurplusStroops / 10000000).toFixed(4)} XLM`);
    console.log(`   Survival Health: ${finalMetabolism.survivalHealthScore}/100 | Solvent: ${finalMetabolism.isSolvent}`);
    return;
  }

  if (command === 'hustle') {
    const sector = (args[1] ? args[1].toUpperCase() : undefined) as HustleSector | undefined;
    const obstacle = (args[2] ? args[2].toUpperCase() : undefined) as ObstacleType | undefined;

    console.log(`🎯 Executing Autonomous Hustle Loop [Sector: ${sector || 'ALL'}, Simulated Obstacle: ${obstacle || 'NONE'}]...`);
    const result = await kernel.executeAutonomousHustle(sector, obstacle);

    console.log('\n🏆 Hustle Execution Completed:');
    console.log(`   Goal ID: ${result.goalId}`);
    console.log(`   Sector: ${result.sector}`);
    console.log(`   Success: ${result.success}`);
    console.log(`   Pivots Executed (Grit Count): ${result.pivotsExecuted}`);
    console.log(`   Obstacles Overcome: ${result.obstaclesOvercome.join(', ') || 'None'}`);
    console.log(`   Gross Earned: ${(result.earnedStroops / 10000000).toFixed(4)} XLM`);
    console.log(`   Compute Cost: ${(result.computeCostStroops / 10000000).toFixed(4)} XLM`);
    console.log(`   Net Profit Margin: ${(result.netMarginStroops / 10000000).toFixed(4)} XLM`);
    console.log(`   Attestation Proof CID: ${result.attestationProofCid}`);
    return;
  }

  // Default: scan
  console.log('📡 Scanning opportunities across all 4 hustle sectors...');
  const opps = await kernel.scanAllSectors();
  opps.forEach((o, idx) => {
    console.log(`${idx + 1}. [${o.sector}] ${o.title}`);
    console.log(`   Expected Yield: ${(o.expectedYieldStroops / 10000000).toFixed(4)} XLM | Confidence: ${o.confidenceScore}%`);
  });
}

main().catch((err) => {
  console.error('Fatal CLI Error:', err);
  process.exit(1);
});
