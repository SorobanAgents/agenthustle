import { ArbitrageScout, ArbitrageSpread } from '../src/sectors/arbitrage-scout.js';

describe('ArbitrageScout', () => {
  let scout: ArbitrageScout;

  beforeEach(() => {
    scout = new ArbitrageScout();
  });

  describe('scanOpportunities', () => {
    it('should return arbitrage opportunities with correct structure', async () => {
      const opportunities = await scout.scanOpportunities();
      
      expect(opportunities).toHaveLength(2);
      opportunities.forEach(opp => {
        expect(opp).toHaveProperty('id');
        expect(opp).toHaveProperty('sector', 'ARBITRAGE');
        expect(opp).toHaveProperty('title');
        expect(opp).toHaveProperty('description');
        expect(opp).toHaveProperty('expectedYieldStroops');
        expect(opp).toHaveProperty('minCapitalRequiredStroops');
        expect(opp).toHaveProperty('confidenceScore');
        expect(opp).toHaveProperty('targetEndpointOrAsset');
        expect(opp).toHaveProperty('payload');
        expect(opp.payload).toHaveProperty('pair');
        expect(opp.payload).toHaveProperty('poolA');
        expect(opp.payload).toHaveProperty('poolB');
        expect(opp.payload).toHaveProperty('priceA');
        expect(opp.payload).toHaveProperty('priceB');
        expect(opp.payload).toHaveProperty('spreadPercent');
        expect(opp.payload).toHaveProperty('estimatedProfitStroops');
      });
    });
  });

  describe('executeArbitrage', () => {
    it('should execute arbitrage and return success with proof', async () => {
      const opportunities = await scout.scanOpportunities();
      const opp = opportunities[0];
      
      const result = await scout.executeArbitrage(opp);
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('earnedStroops', opp.expectedYieldStroops);
      expect(result).toHaveProperty('txProof');
      expect(typeof result.txProof).toBe('string');
    });
  });
});
