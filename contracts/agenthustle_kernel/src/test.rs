#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, symbol_short, Address, BytesN, Env, Symbol};

#[test]
fn test_hustle_goal_lifecycle_and_pivot() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(AgentHustleKernel, ());
    let client = AgentHustleKernelClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let agent = Address::generate(&env);
    let recipient = Address::generate(&env);

    client.initialize(&admin);

    // 1. Register a new Arbitrage Goal
    let sector = symbol_short!("ARBITRAG");
    let target_yield: i128 = 50_000_000; // 5 XLM
    let min_required: i128 = 10_000_000; // 1 XLM
    let bond: i128 = 1_000_000; // 0.1 XLM

    let goal_id = client.register_goal(
        &agent,
        &sector,
        &target_yield,
        &min_required,
        &bond,
        &recipient,
    );
    assert_eq!(goal_id, 1);

    let goal_opt = client.get_goal(&1);
    assert!(goal_opt.is_some());
    let goal = goal_opt.unwrap();
    assert_eq!(goal.status, 1); // ACTIVE
    assert_eq!(goal.attempt_count, 1);

    // 2. Simulate Obstacle: Hit a 403 Anti-Bot Wall, then Pivot to AgentPass ZKP
    let obstacle_type = symbol_short!("BOT_WALL");
    let pivot_strategy = symbol_short!("PASS_ZKP");
    client.record_obstacle_pivot(&1, &obstacle_type, &pivot_strategy);

    let updated_goal = client.get_goal(&1).unwrap();
    assert_eq!(updated_goal.status, 3); // PIVOTED
    assert_eq!(updated_goal.attempt_count, 2);

    let obs = client.get_obstacle_record(&1, &1).unwrap();
    assert_eq!(obs.obstacle_type, obstacle_type);
    assert_eq!(obs.pivot_strategy, pivot_strategy);

    // 3. Complete Goal with Proof CID and Earnings
    let proof = BytesN::from_array(&env, &[7u8; 32]);
    let earned: i128 = 45_000_000; // 4.5 XLM earned
    let ok = client.complete_goal(&1, &proof, &earned);
    assert!(ok);

    let completed_goal = client.get_goal(&1).unwrap();
    assert_eq!(completed_goal.status, 2); // COMPLETED
    assert_eq!(completed_goal.proof_cid, proof);

    // 4. Verify Metabolism State
    let metabolism = client.get_metabolism(&agent);
    assert_eq!(metabolism.total_earned_stroops, 45_000_000);
    assert!(metabolism.is_solvent);
    assert_eq!(metabolism.survival_health_score, 100);

    // 5. Fund Compute Metabolism (pay for LLM inference)
    let compute_cost: i128 = 5_000_000; // 0.5 XLM
    client.fund_compute_metabolism(&agent, &compute_cost);

    let meta2 = client.get_metabolism(&agent);
    assert_eq!(meta2.total_compute_funded_stroops, 5_000_000);
    assert!(meta2.is_solvent);
}
