#![cfg(test)]

use super::*;
use soroban_sdk::{
    symbol_short,
    testutils::Address as _,
    token::StellarAssetClient,
    Env,
};

#[test]
fn test_bonded_hustle_goal_pivot_chain_and_metabolism_sac() {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let sponsor = Address::generate(&env);
    let agent = Address::generate(&env);
    let recipient = Address::generate(&env);
    let treasury = Address::generate(&env);

    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let sac_admin = StellarAssetClient::new(&env, &sac.address());
    let token_client = token::Client::new(&env, &sac.address());
    sac_admin.mint(&sponsor, &500_000_000);
    sac_admin.mint(&agent, &200_000_000);

    let contract_id = env.register(AgentHustleKernel, ());
    let client = AgentHustleKernelClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &treasury);

    client.fund_reward_pool(&sponsor, &300_000_000);

    let goal_id = client.register_goal(
        &agent,
        &symbol_short!("arb_xlm"),
        &200_000_000i128,
        &100_000_000i128,
        &50_000_000i128,
        &recipient,
    );
    assert_eq!(token_client.balance(&agent), 150_000_000);

    let goal = client.get_goal(&goal_id).unwrap();
    let chain_1 = client.record_obstacle_pivot(
        &goal_id,
        &symbol_short!("cf_403"),
        &symbol_short!("agentpass"),
        &goal.pivot_chain_hash,
    );
    assert_ne!(chain_1, goal.pivot_chain_hash);

    client.fund_compute_metabolism(&agent, &20_000_000);
    assert_eq!(token_client.balance(&treasury), 20_000_000);

    let proof = BytesN::from_array(&env, &[8u8; 32]);
    assert!(client.complete_goal(&goal_id, &proof, &120_000_000));

    // Recipient receives 50_000_000 returned bond + 120_000_000 reward payout
    assert_eq!(token_client.balance(&recipient), 170_000_000);
    let meta = client.get_metabolism(&agent);
    assert!(meta.is_solvent);
    assert_eq!(meta.survival_health_score, 100);
}

#[test]
#[should_panic(expected = "Error(Contract, #8)")]
fn test_tampered_pivot_chain_rejected() {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let agent = Address::generate(&env);
    let treasury = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    StellarAssetClient::new(&env, &sac.address()).mint(&agent, &100_000_000);

    let contract_id = env.register(AgentHustleKernel, ());
    let client = AgentHustleKernelClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &treasury);

    let goal_id = client.register_goal(
        &agent,
        &symbol_short!("bounty"),
        &100_000_000i128,
        &50_000_000i128,
        &10_000_000i128,
        &agent,
    );
    client.record_obstacle_pivot(
        &goal_id,
        &symbol_short!("cf_403"),
        &symbol_short!("retry"),
        &BytesN::from_array(&env, &[99u8; 32]),
    );
}
