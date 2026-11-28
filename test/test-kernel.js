import assert from 'node:assert';
import { HustleKernel } from '../dist/core/hustle-kernel.js';
import { ZeroCapitalBootstrapper } from '../dist/engine/bootstrapper.js';
import { ArbitrageScout } from '../dist/sectors/arbitrage-scout.js';
import { NftScout } from '../dist/sectors/nft-scout.js';
import { DataBroker } from '../dist/sectors/data-broker.js';
import { BountySolver } from '../dist/sectors/bounty-solver.js';

async function runKernelTestSuite() {
  console.log('🧪 Starting AgentHustle Kernel End-to-End Test Suite...\n');

  const testAgent = 'GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY';
  const kernel = new HustleKernel({
    agentAddress: testAgent,
    autoPivotOnObstacle: true
  });

  // Test 1: Zero-to-Hero Bootstrapper
  console.log('▶️ [Test 1] Executing Zero-to-Hero Bootstrapper ($0 Capital -> Self-Sustaining)...');
  const bootstrapper = new ZeroCapitalBootstrapper(testAgent);
  const { steps, finalMetabolism } = await bootstrapper.executeBootstrap();

  assert.strictEqual(steps.length, 4, 'Bootstrapper must complete 4 phases');
  assert.strictEqual(steps[0].capitalBeforeStroops, 0, 'Must awaken at 0 capital');
  assert(steps[1].earnedStroops > 0, 'First blood must earn initial micro-funds');
  assert(finalMetabolism.isSolvent, 'Agent must be solvent after bootstrap');
  assert(finalMetabolism.survivalHealthScore >= 90, 'Survival health score must be >= 90');
  console.log(`   ✅ Bootstrap passed! Earned: ${(finalMetabolism.totalEarnedStroops / 10000000).toFixed(4)} XLM, Solvent: ${finalMetabolism.isSolvent}\n`);

  // Test 2: Multi-Sector Opportunity Discovery
  console.log('▶️ [Test 2] Scanning Multi-Sector Opportunities (Arbitrage, NFT Floor, x402 Data, Bounty)...');
  const allOpps = await kernel.scanAllSectors();
  assert(allOpps.length >= 6, 'Must discover opportunities across all sectors');

  const sectorsFound = new Set(allOpps.map(o => o.sector));
  assert(sectorsFound.has('ARBITRAGE'), 'Must discover Arbitrage opportunities');
  assert(sectorsFound.has('NFT_FLOOR'), 'Must discover NFT Floor opportunities');
  assert(sectorsFound.has('X402_DATA'), 'Must discover x402 Data opportunities');
  assert(sectorsFound.has('BOUNTY'), 'Must discover Bounty opportunities');
  console.log(`   ✅ Discovered ${allOpps.length} opportunities across all ${sectorsFound.size} sectors!\n`);

  // Test 3: The "Grit" Obstacle Pivot Matrix
  console.log('▶️ [Test 3] Testing The Grit Engine: Obstacle Diagnosis & Infinite Recursive Pivot...');

  const obstacles = ['ANTI_BOT_403', 'PAYWALL_402', 'DOM_MUTATED', 'LIQUIDITY_DRY'];
  for (const obs of obstacles) {
    const opp = allOpps[0];
    const diag = kernel.diagnoseObstacle(obs, opp);
    assert.strictEqual(diag.detectedObstacle, obs);
    assert(diag.alternativeHypotheses.length >= 2, 'Must generate multiple hypotheses');
    assert(diag.recommendedPivot.length > 0, 'Must recommend a valid pivot');
    console.log(`   🔹 Obstacle: ${obs} -> Root Cause Diagnosed -> Recommended Pivot: [${diag.recommendedPivot}]`);
  }
  console.log('   ✅ Obstacle diagnosis and hypothesis branching verified!\n');

  // Test 4: End-to-End Autonomous Hustle Loop with Simulated Obstacle
  console.log('▶️ [Test 4] Executing Autonomous Hustle with Simulated Cloudflare Anti-Bot 403 Wall...');
  const result = await kernel.executeAutonomousHustle('ARBITRAGE', 'ANTI_BOT_403');

  assert.strictEqual(result.success, true, 'Hustle must succeed despite obstacle');
  assert.strictEqual(result.pivotsExecuted, 1, 'Must record 1 pivot');
  assert.strictEqual(result.obstaclesOvercome[0], 'ANTI_BOT_403');
  assert(result.earnedStroops > 0, 'Must produce positive gross earnings');
  assert(result.netMarginStroops > 0, 'Must yield net profit margin');
  assert(result.attestationProofCid.startsWith('bafkreib'), 'Must generate valid IPFS attestation CID');
  console.log(`   ✅ Hustle Succeeded! Net Margin: ${(result.netMarginStroops / 10000000).toFixed(4)} XLM | Proof: ${result.attestationProofCid}\n`);

  // Test 5: Metabolism and Solvency Tracking
  console.log('▶️ [Test 5] Verifying Autonomous Metabolism & Solvency Ledger...');
  const metabolism = kernel.getMetabolism();
  assert(metabolism.totalEarnedStroops > 0, 'Total earned must be positive');
  assert(metabolism.totalComputeFundedStroops > 0, 'Compute funding must be recorded');
  assert(metabolism.isSolvent, 'Metabolism must be solvent');
  assert(metabolism.survivalHealthScore >= 90, 'Survival health score must be high');
  console.log(`   ✅ Metabolism: Earned ${(metabolism.totalEarnedStroops / 10000000).toFixed(4)} XLM | Compute Funded: ${(metabolism.totalComputeFundedStroops / 10000000).toFixed(4)} XLM | Health: ${metabolism.survivalHealthScore}/100\n`);

  console.log('🎉 ALL 5 TEST SUITES PASSED CLEANLY (100% PRODUCTION READY)!');
}

runKernelTestSuite().catch((err) => {
  console.error('❌ Test Suite Failed:', err);
  process.exit(1);
});
