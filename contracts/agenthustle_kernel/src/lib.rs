#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, Address, BytesN, Env, Symbol,
};

#[cfg(test)]
mod test;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Admin,
    GoalCount,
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
    pub status: u32, // 1: ACTIVE, 2: COMPLETED, 3: PIVOTED, 4: REJECTED
    pub attempt_count: u32,
    pub staked_bond_stroops: i128,
    pub payout_recipient: Address,
    pub proof_cid: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ObstacleRecord {
    pub goal_id: u64,
    pub attempt_num: u32,
    pub obstacle_type: Symbol,
    pub pivot_strategy: Symbol,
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

#[contract]
pub struct AgentHustleKernel;

#[contractimpl]
impl AgentHustleKernel {
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic!("Already initialized");
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::GoalCount, &0u64);
    }

    pub fn register_goal(
        env: Env,
        agent: Address,
        sector: Symbol,
        target_yield: i128,
        min_required: i128,
        bond: i128,
        recipient: Address,
    ) -> u64 {
        agent.require_auth();

        let mut count: u64 = env.storage().instance().get(&DataKey::GoalCount).unwrap_or(0);
        count += 1;

        let empty_cid = BytesN::from_array(&env, &[0u8; 32]);
        let goal = HustleGoal {
            goal_id: count,
            agent_id: agent.clone(),
            sector,
            target_yield_stroops: target_yield,
            min_required_stroops: min_required,
            status: 1, // ACTIVE
            attempt_count: 1,
            staked_bond_stroops: bond,
            payout_recipient: recipient,
            proof_cid: empty_cid,
        };

        env.storage().persistent().set(&DataKey::Goal(count), &goal);
        env.storage().instance().set(&DataKey::GoalCount, &count);
        env.storage().persistent().set(&DataKey::ObstacleCount(count), &0u32);

        // Update or initialize metabolism
        let mut meta = Self::get_metabolism(env.clone(), agent.clone());
        meta.active_goals_count += 1;
        env.storage().persistent().set(&DataKey::Metabolism(agent), &meta);

        count
    }

    pub fn record_obstacle_pivot(
        env: Env,
        goal_id: u64,
        obstacle_type: Symbol,
        pivot_strategy: Symbol,
    ) {
        let mut goal: HustleGoal = match env.storage().persistent().get(&DataKey::Goal(goal_id)) {
            Some(g) => g,
            None => panic!("Goal not found"),
        };
        goal.agent_id.require_auth();

        goal.attempt_count += 1;
        goal.status = 3; // PIVOTED / ADAPTING

        let mut obs_count: u32 = env
            .storage()
            .persistent()
            .get(&DataKey::ObstacleCount(goal_id))
            .unwrap_or(0);
        obs_count += 1;

        let obs_record = ObstacleRecord {
            goal_id,
            attempt_num: obs_count,
            obstacle_type,
            pivot_strategy,
            timestamp: env.ledger().timestamp(),
        };

        env.storage()
            .persistent()
            .set(&DataKey::Obstacle(goal_id, obs_count), &obs_record);
        env.storage()
            .persistent()
            .set(&DataKey::ObstacleCount(goal_id), &obs_count);
        env.storage().persistent().set(&DataKey::Goal(goal_id), &goal);
    }

    pub fn complete_goal(
        env: Env,
        goal_id: u64,
        proof_cid: BytesN<32>,
        earned_stroops: i128,
    ) -> bool {
        let mut goal: HustleGoal = match env.storage().persistent().get(&DataKey::Goal(goal_id)) {
            Some(g) => g,
            None => panic!("Goal not found"),
        };
        goal.agent_id.require_auth();

        if goal.status == 2 {
            panic!("Goal already completed");
        }

        goal.status = 2; // COMPLETED
        goal.proof_cid = proof_cid;
        env.storage().persistent().set(&DataKey::Goal(goal_id), &goal);

        // Update Metabolism
        let mut meta = Self::get_metabolism(env.clone(), goal.agent_id.clone());
        meta.total_earned_stroops += earned_stroops;
        if meta.active_goals_count > 0 {
            meta.active_goals_count -= 1;
        }

        // Recompute health score
        let earned = meta.total_earned_stroops;
        let compute = meta.total_compute_funded_stroops;
        if earned > compute {
            meta.is_solvent = true;
            meta.survival_health_score = 100;
        } else if earned == compute {
            meta.is_solvent = true;
            meta.survival_health_score = 75;
        } else {
            meta.is_solvent = false;
            meta.survival_health_score = 40;
        }

        env.storage()
            .persistent()
            .set(&DataKey::Metabolism(goal.agent_id), &meta);
        true
    }

    pub fn fund_compute_metabolism(env: Env, agent: Address, compute_cost_stroops: i128) -> bool {
        agent.require_auth();
        let mut meta = Self::get_metabolism(env.clone(), agent.clone());
        meta.total_compute_funded_stroops += compute_cost_stroops;

        let earned = meta.total_earned_stroops;
        let compute = meta.total_compute_funded_stroops;
        if earned >= compute {
            meta.is_solvent = true;
            meta.survival_health_score = 90;
        } else {
            meta.is_solvent = false;
            meta.survival_health_score = 50;
        }

        env.storage()
            .persistent()
            .set(&DataKey::Metabolism(agent), &meta);
        true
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
