import { BountySolver, BountySpec } from '../src/sectors/bounty-solver.js';

describe('BountySolver', () => {
  let solver: BountySolver;

  beforeEach(() => {
    solver = new BountySolver();
  });

  describe('scanOpportunities', () => {
    it('should return bounty opportunities with correct structure', async () => {
      const opportunities = await solver.scanOpportunities();
      
      expect(opportunities).toHaveLength(2);
      opportunities.forEach(opp => {
        expect(opp).toHaveProperty('id');
        expect(opp).toHaveProperty('sector', 'BOUNTY');
        expect(opp).toHaveProperty('title');
        expect(opp).toHaveProperty('description');
        expect(opp).toHaveProperty('expectedYieldStroops');
        expect(opp).toHaveProperty('minCapitalRequiredStroops', 0);
        expect(opp).toHaveProperty('confidenceScore');
        expect(opp).toHaveProperty('targetEndpointOrAsset');
        expect(opp).toHaveProperty('payload');
        expect(opp.payload).toHaveProperty('repo');
        expect(opp.payload).toHaveProperty('issueNumber');
        expect(opp.payload).toHaveProperty('title');
        expect(opp.payload).toHaveProperty('rewardStroops');
        expect(opp.payload).toHaveProperty('complexity');
      });
    });
  });

  describe('solveBounty', () => {
    it('should solve bounty and return success with proof', async () => {
      const opportunities = await solver.scanOpportunities();
      const opp = opportunities[0];
      
      const result = await solver.solveBounty(opp);
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('earnedStroops', opp.expectedYieldStroops);
      expect(result).toHaveProperty('txProof');
      expect(typeof result.txProof).toBe('string');
    });
  });
});
