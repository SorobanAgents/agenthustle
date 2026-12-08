import assert from 'node:assert/strict';
import { ArbitrageScout } from '../dist/sectors/arbitrage-scout.js';
import { BountySolver } from '../dist/sectors/bounty-solver.js';
import { DataBroker } from '../dist/sectors/data-broker.js';
import { NftScout } from '../dist/sectors/nft-scout.js';

async function runTests() {
  let passed = 0;

  // 1. ArbitrageScout
  {
    const scout = new ArbitrageScout();
    const opps = await scout.scanOpportunities();
    assert.equal(opps.length, 2, 'ArbitrageScout should return 2 spread opportunities');
    for (const opp of opps) {
      assert.equal(opp.sector, 'ARBITRAGE');
      assert.ok(opp.expectedYieldStroops > 0);
      assert.equal(opp.minCapitalRequiredStroops, 10_000_000);
      assert.equal(opp.confidenceScore, 94);
      assert.ok(opp.payload && typeof opp.payload.spreadPercent === 'number');
    }
    const exec = await scout.executeArbitrage(opps[0]);
    assert.equal(exec.success, true);
    assert.equal(exec.earnedStroops, opps[0].expectedYieldStroops);
    assert.match(exec.txProof, /^bafkreib.+arbproof$/);
    passed += 1;
    console.log('✅ 1. ArbitrageScout scan + executeArbitrage passed');
  }

  // 2. BountySolver
  {
    const solver = new BountySolver();
    const opps = await solver.scanOpportunities();
    assert.equal(opps.length, 2, 'BountySolver should return 2 bounty opportunities');
    for (const opp of opps) {
      assert.equal(opp.sector, 'BOUNTY');
      assert.equal(opp.minCapitalRequiredStroops, 0, 'Bounties require zero capital');
      assert.ok(opp.expectedYieldStroops > 0);
      assert.match(opp.targetEndpointOrAsset, /^https:\/\/github\.com\//);
    }
    const exec = await solver.solveBounty(opps[0]);
    assert.equal(exec.success, true);
    assert.equal(exec.earnedStroops, opps[0].expectedYieldStroops);
    assert.match(exec.txProof, /^bafkreib.+bountypr$/);
    passed += 1;
    console.log('✅ 2. BountySolver scan + solveBounty passed');
  }

  // 3. DataBroker
  {
    const broker = new DataBroker();
    const opps = await broker.scanOpportunities();
    assert.equal(opps.length, 2, 'DataBroker should return 2 x402 data feed opportunities');
    for (const opp of opps) {
      assert.equal(opp.sector, 'X402_DATA');
      assert.equal(opp.minCapitalRequiredStroops, 0, 'Data feeds require zero initial capital');
      assert.equal(opp.confidenceScore, 98);
      assert.match(opp.targetEndpointOrAsset, /^x402:\/\//);
    }
    const defaultServe = await broker.serveDataQuery(opps[0]);
    assert.equal(defaultServe.success, true);
    assert.equal(defaultServe.earnedStroops, 1000 * 10);
    assert.match(defaultServe.txProof, /^bafkreib.+x402data$/);

    const customServe = await broker.serveDataQuery(opps[1], 25);
    assert.equal(customServe.success, true);
    assert.equal(customServe.earnedStroops, 2500 * 25);
    passed += 1;
    console.log('✅ 3. DataBroker scan + serveDataQuery (default & custom) passed');
  }

  // 4. NftScout
  {
    const nft = new NftScout();
    const opps = await nft.scanOpportunities();
    assert.equal(opps.length, 2, 'NftScout should return 2 floor anomaly opportunities');
    for (const opp of opps) {
      assert.equal(opp.sector, 'NFT_FLOOR');
      assert.ok(opp.minCapitalRequiredStroops > 0);
      assert.ok(opp.expectedYieldStroops > 0);
      assert.equal(opp.confidenceScore, 89);
      assert.ok(opp.targetEndpointOrAsset.includes(':#'));
    }
    const exec = await nft.executeNftFlip(opps[0]);
    assert.equal(exec.success, true);
    assert.equal(exec.earnedStroops, opps[0].expectedYieldStroops);
    assert.match(exec.txProof, /^bafkreib.+nftproof$/);
    passed += 1;
    console.log('✅ 4. NftScout scan + executeNftFlip passed');
  }

  // 5. Offline determinism check: scanning twice yields identical economic payloads
  {
    const [a1, a2] = await Promise.all([
      new ArbitrageScout().scanOpportunities(),
      new ArbitrageScout().scanOpportunities(),
    ]);
    assert.deepEqual(
      a1.map((o) => ({ sector: o.sector, yield: o.expectedYieldStroops, target: o.targetEndpointOrAsset })),
      a2.map((o) => ({ sector: o.sector, yield: o.expectedYieldStroops, target: o.targetEndpointOrAsset }))
    );
    passed += 1;
    console.log('✅ 5. Deterministic offline sector scans verified');
  }

  console.log(`\n🎉 ALL ${passed}/5 SECTOR SCOUT TESTS PASSED!`);
}

runTests().catch((err) => {
  console.error('❌ Sector scout test failed:', err);
  process.exit(1);
});
