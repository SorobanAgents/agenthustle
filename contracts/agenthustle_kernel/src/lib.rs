#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Bytes,
    BytesN, Env, Symbol,
};

#[cfg(test)]
mod test;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum HustleError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    GoalNotFound = 4,
    GoalAlreadyCompleted = 5,
    ZeroProofCid = 6,
    YieldBelowMinimum = 7,
    InvalidPivotChain = 8,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Admin,
    Token,
    ComputeTreasury,
    GoalCount,
    RewardPoolStroops,
    Goal(u64),
    Metabolism(Address),
    ObstacleCount(u64),
    Obstacle(u64, u32),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct HustleGoal {
    pub goal_id: u64,
    pub agent_id: Address,
    pub sector: Symbol,
    pub target_yield_stroops: i128,
    pub min_required_stroops: i128,
    pub status: u32, // 1: ACTIVE, 2: COMPLETED, 3: PIVOTED
    pub attempt_count: u32,
    pub staked_bond_stroops: i128,
    pub payout_recipient: Address,
    pub pivot_chain_hash: BytesN<32>,
    pub proof_cid: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ObstacleRecord {
    pub goal_id: u64,
    pub attempt_num: u32,
    pub obstacle_type: Symbol,
    pub pivot_strategy: Symbol,
    pub chain_hash: BytesN<32>,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MetabolismState {
    pub agent_id: Address,
    pub total_earned_stroops: i128,
    pub total_compute_funded_stroops: i128,
    pub survival_health_score: u32,
    pub is_solvent: bool,
    pub active_goals_count: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GoalSettledEvent {
    pub goal_id: u64,
    pub recipient: Address,
    pub returned_bond_stroops: i128,
    pub reward_stroops: i128,
}

#[contract]
pub struct AgentHustleKernel;

#[contractimpl]
impl AgentHustleKernel {
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        compute_treasury: Address,
    ) -> Result<(), HustleError> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(HustleError::AlreadyInitialized);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage()
            .instance()
            .set(&DataKey::ComputeTreasury, &compute_treasury);
        env.storage().instance().set(&DataKey::GoalCount, &0u64);
        env.storage()
            .instance()
            .set(&DataKey::RewardPoolStroops, &0i128);
        Ok(())
    }

    /// Funds the SAC reward pool used to incentivize autonomous goal execution.
    pub fn fund_reward_pool(
        env: Env,
        sponsor: Address,
        amount_stroops: i128,
    ) -> Result<i128, HustleError> {
        sponsor.require_auth();
        if amount_stroops <= 0 {
            return Err(HustleError::InvalidAmount);
        }
        let token_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(HustleError::NotInitialized)?;

        token::Client::new(&env, &token_addr).transfer(
            &sponsor,
            &env.current_contract_address(),
            &amount_stroops,
        );

        let pool: i128 = env
            .storage()
            .instance()
            .get(&DataKey::RewardPoolStroops)
            .unwrap_or(0);
        let updated = pool + amount_stroops;
        env.storage()
            .instance()
            .set(&DataKey::RewardPoolStroops, &updated);
        Ok(updated)
    }

    /// Registers an autonomous hustle goal while locking the agent's real SAC performance bond.
    pub fn register_goal(
        env: Env,
        agent: Address,
        sector: Symbol,
        target_yield: i128,
        min_required: i128,
        bond_stroops: i128,
        recipient: Address,
    ) -> Result<u64, HustleError> {
        agent.require_auth();
        if bond_stroops <= 0 || min_required < 0 || target_yield < min_required {
            return Err(HustleError::InvalidAmount);
        }
        let token_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(HustleError::NotInitialized)?;

        token::Client::new(&env, &token_addr).transfer(
            &agent,
            &env.current_contract_address(),
            &bond_stroops,
        );

        let count: u64 = env.storage().instance().get(&DataKey::GoalCount).unwrap_or(0) + 1;
        let genesis_hash: BytesN<32> = env
            .crypto()
            .sha256(&Bytes::from_slice(&env, &count.to_be_bytes()))
            .into();

        let goal = HustleGoal {
            goal_id: count,
            agent_id: agent.clone(),
            sector,
            target_yield_stroops: target_yield,
            min_required_stroops: min_required,
            status: 1,
            attempt_count: 1,
            staked_bond_stroops: bond_stroops,
            payout_recipient: recipient,
            pivot_chain_hash: genesis_hash,
            proof_cid: BytesN::from_array(&env, &[0u8; 32]),
        };

        env.storage().persistent().set(&DataKey::Goal(count), &goal);
        env.storage().instance().set(&DataKey::GoalCount, &count);
        env.storage()
            .persistent()
            .set(&DataKey::ObstacleCount(count), &0u32);

        let mut meta = Self::get_metabolism(env.clone(), agent.clone());
        meta.active_goals_count += 1;
        env.storage()
            .persistent()
            .set(&DataKey::Metabolism(agent), &meta);

        Ok(count)
    }

    /// Appends a cryptographically linked obstacle-pivot record onto the goal's SHA-256 chain.
    pub fn record_obstacle_pivot(
        env: Env,
        goal_id: u64,
        obstacle_type: Symbol,
        pivot_strategy: Symbol,
        expected_prev_hash: BytesN<32>,
    ) -> Result<BytesN<32>, HustleError> {
        let mut goal: HustleGoal = env
            .storage()
            .persistent()
            .get(&DataKey::Goal(goal_id))
            .ok_or(HustleError::GoalNotFound)?;
        goal.agent_id.require_auth();

        if expected_prev_hash != goal.pivot_chain_hash {
            return Err(HustleError::InvalidPivotChain);
        }

        goal.attempt_count += 1;
        goal.status = 3;

        let mut obs_count: u32 = env
            .storage()
            .persistent()
            .get(&DataKey::ObstacleCount(goal_id))
            .unwrap_or(0);
        obs_count += 1;

        let mut preimage = Bytes::from_slice(&env, &expected_prev_hash.to_array());
        preimage.append(&Bytes::from_slice(&env, &obs_count.to_be_bytes()));
        let next_hash: BytesN<32> = env.crypto().sha256(&preimage).into();
        goal.pivot_chain_hash = next_hash.clone();

        let obs_record = ObstacleRecord {
            goal_id,
            attempt_num: obs_count,
            obstacle_type,
            pivot_strategy,
            chain_hash: next_hash.clone(),
            timestamp: env.ledger().timestamp(),
        };

        env.storage()
            .persistent()
            .set(&DataKey::Obstacle(goal_id, obs_count), &obs_record);
        env.storage()
            .persistent()
            .set(&DataKey::ObstacleCount(goal_id), &obs_count);
        env.storage()
            .persistent()
            .set(&DataKey::Goal(goal_id), &goal);

        Ok(next_hash)
    }

    /// Completes a goal with non-zero execution proof, unlocking bonded SAC + bonus yield from reward pool.
    pub fn complete_goal(
        env: Env,
        goal_id: u64,
        proof_cid: BytesN<32>,
        earned_stroops: i128,
    ) -> Result<bool, HustleError> {
        let mut goal: HustleGoal = env
            .storage()
            .persistent()
            .get(&DataKey::Goal(goal_id))
            .ok_or(HustleError::GoalNotFound)?;
        goal.agent_id.require_auth();

        if goal.status == 2 {
            return Err(HustleError::GoalAlreadyCompleted);
        }
        if proof_cid == BytesN::from_array(&env, &[0u8; 32]) {
            return Err(HustleError::ZeroProofCid);
        }
        if earned_stroops < goal.min_required_stroops {
            return Err(HustleError::YieldBelowMinimum);
        }

        let token_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(HustleError::NotInitialized)?;

        let mut reward_pool: i128 = env
            .storage()
            .instance()
            .get(&DataKey::RewardPoolStroops)
            .unwrap_or(0);
        let reward_payout = if reward_pool >= earned_stroops {
            reward_pool -= earned_stroops;
            env.storage()
                .instance()
                .set(&DataKey::RewardPoolStroops, &reward_pool);
            earned_stroops
        } else {
            0
        };

        let bond_return = goal.staked_bond_stroops;
        goal.staked_bond_stroops = 0;
        goal.status = 2;
        goal.proof_cid = proof_cid;
        env.storage()
            .persistent()
            .set(&DataKey::Goal(goal_id), &goal);

        let total_transfer = bond_return + reward_payout;
        if total_transfer > 0 {
            token::Client::new(&env, &token_addr).transfer(
                &env.current_contract_address(),
                &goal.payout_recipient,
                &total_transfer,
            );
        }

        let mut meta = Self::get_metabolism(env.clone(), goal.agent_id.clone());
        meta.total_earned_stroops += earned_stroops;
        if meta.active_goals_count > 0 {
            meta.active_goals_count -= 1;
        }
        let (solvent, score) = compute_solvency(meta.total_earned_stroops, meta.total_compute_funded_stroops);
        meta.is_solvent = solvent;
        meta.survival_health_score = score;

        env.storage()
            .persistent()
            .set(&DataKey::Metabolism(goal.agent_id), &meta);

        GoalSettledEvent {
            goal_id,
            recipient: goal.payout_recipient,
            returned_bond_stroops: bond_return,
            reward_stroops: reward_payout,
        }
        .publish(&env);

        Ok(true)
    }

    /// Pays real SAC tokens to the compute treasury and updates agent solvency score.
    pub fn fund_compute_metabolism(
        env: Env,
        agent: Address,
        compute_cost_stroops: i128,
    ) -> Result<bool, HustleError> {
        agent.require_auth();
        if compute_cost_stroops <= 0 {
            return Err(HustleError::InvalidAmount);
        }

        let token_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(HustleError::NotInitialized)?;
        let treasury: Address = env
            .storage()
            .instance()
            .get(&DataKey::ComputeTreasury)
            .ok_or(HustleError::NotInitialized)?;

        token::Client::new(&env, &token_addr).transfer(&agent, &treasury, &compute_cost_stroops);

        let mut meta = Self::get_metabolism(env.clone(), agent.clone());
        meta.total_compute_funded_stroops += compute_cost_stroops;
        let (solvent, score) = compute_solvency(meta.total_earned_stroops, meta.total_compute_funded_stroops);
        meta.is_solvent = solvent;
        meta.survival_health_score = score;

        env.storage()
            .persistent()
            .set(&DataKey::Metabolism(agent), &meta);
        Ok(true)
    }

    pub fn get_goal(env: Env, goal_id: u64) -> Option<HustleGoal> {
        env.storage().persistent().get(&DataKey::Goal(goal_id))
    }

    pub fn get_metabolism(env: Env, agent: Address) -> MetabolismState {
        env.storage()
            .persistent()
            .get(&DataKey::Metabolism(agent.clone()))
            .unwrap_or(MetabolismState {
                agent_id: agent,
                total_earned_stroops: 0,
                total_compute_funded_stroops: 0,
                survival_health_score: 100,
                is_solvent: true,
                active_goals_count: 0,
            })
    }

    pub fn get_obstacle_record(env: Env, goal_id: u64, attempt_num: u32) -> Option<ObstacleRecord> {
        env.storage()
            .persistent()
            .get(&DataKey::Obstacle(goal_id, attempt_num))
    }
}

fn compute_solvency(earned: i128, compute: i128) -> (bool, u32) {
    if earned > compute {
        (true, 100)
    } else if earned == compute {
        (true, 80)
    } else {
        (false, 40)
    }
}
