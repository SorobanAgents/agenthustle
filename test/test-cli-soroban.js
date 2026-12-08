import assert from 'node:assert/strict';
import { runCli, DEFAULT_AGENT_ADDRESS } from '../dist/cli/agenthustle-cli.js';
import { SorobanModuleClient, SOROBAN_TESTNET_DEPLOYMENT } from '../dist/soroban-adapter.js';

async function runTests() {
  let passed = 0;

  // 1. goal --dry-run builds valid Soroban contract call operation XDR without RPC
  {
    const lines = [];
    const code = await runCli(['goal', '1', '--dry-run'], { log: (m) => lines.push(m) });
    assert.equal(code, 0);
    const out = JSON.parse(lines.join('\n'));
    assert.equal(out.mode, 'dry-run');
    assert.equal(out.contractId, SOROBAN_TESTNET_DEPLOYMENT.contractId);
    assert.equal(out.method, 'get_goal');
    assert.equal(out.args.goal_id, '1');
    assert.ok(typeof out.operationXdr === 'string' && out.operationXdr.length > 20);
    passed += 1;
    console.log('✅ 1. CLI goal --dry-run passed');
  }

  // 2. metabolism --dry-run builds valid Soroban address ScVal & operation XDR
  {
    const lines = [];
    const code = await runCli(['metabolism', DEFAULT_AGENT_ADDRESS, '--dry-run'], { log: (m) => lines.push(m) });
    assert.equal(code, 0);
    const out = JSON.parse(lines.join('\n'));
    assert.equal(out.mode, 'dry-run');
    assert.equal(out.method, 'get_metabolism');
    assert.equal(out.args.agent, DEFAULT_AGENT_ADDRESS);
    assert.ok(typeof out.operationXdr === 'string' && out.operationXdr.length > 20);
    passed += 1;
    console.log('✅ 2. CLI metabolism --dry-run passed');
  }

  // 3. goal live simulateRead wiring (mocked SorobanModuleClient)
  {
    const lines = [];
    let called = null;
    const code = await runCli(['goal', '42'], {
      log: (m) => lines.push(m),
      createSorobanClient: (cid, url, pass) => {
        const real = new SorobanModuleClient(cid, url, pass);
        return {
          contractId: real.contractId,
          rpcUrl: real.rpcUrl,
          networkPassphrase: real.networkPassphrase,
          buildCallOperation: (...a) => real.buildCallOperation(...a),
          simulateRead: async (caller, method) => {
            called = { caller, method };
            return { id: 42n, reward_stroops: 5000000n, completed: true };
          },
        };
      },
    });
    assert.equal(code, 0);
    assert.deepEqual(called, { caller: DEFAULT_AGENT_ADDRESS, method: 'get_goal' });
    const out = JSON.parse(lines.join('\n'));
    assert.equal(out.mode, 'simulateRead');
    assert.equal(out.result.id, '42');
    assert.equal(out.result.completed, true);
    passed += 1;
    console.log('✅ 3. CLI goal simulateRead wiring passed');
  }

  // 4. metabolism live simulateRead wiring (mocked SorobanModuleClient)
  {
    const lines = [];
    const code = await runCli(['metabolism', DEFAULT_AGENT_ADDRESS], {
      log: (m) => lines.push(m),
      createSorobanClient: (cid, url, pass) => {
        const real = new SorobanModuleClient(cid, url, pass);
        return {
          contractId: real.contractId,
          rpcUrl: real.rpcUrl,
          networkPassphrase: real.networkPassphrase,
          buildCallOperation: (...a) => real.buildCallOperation(...a),
          simulateRead: async () => ({ total_earned: 10000000n, is_solvent: true }),
        };
      },
    });
    assert.equal(code, 0);
    const out = JSON.parse(lines.join('\n'));
    assert.equal(out.mode, 'simulateRead');
    assert.equal(out.result.total_earned, '10000000');
    assert.equal(out.result.is_solvent, true);
    passed += 1;
    console.log('✅ 4. CLI metabolism simulateRead wiring passed');
  }

  // 5. Invalid goalId rejected cleanly
  {
    await assert.rejects(() => runCli(['goal', 'not-a-number', '--dry-run']), /Usage: agenthustle goal/);
    passed += 1;
    console.log('✅ 5. Invalid goalId error handling passed');
  }

  console.log(`\n🎉 ALL ${passed}/5 CLI SOROBAN TESTS PASSED!`);
}

runTests().catch((err) => {
  console.error('❌ CLI Soroban test failed:', err);
  process.exit(1);
});
