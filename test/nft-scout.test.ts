import { NftScout, NftAnomaly } from '../src/sectors/nft-scout.js';

describe('NftScout', () => {
  let scout: NftScout;

  beforeEach(() => {
    scout = new NftScout();
  });

  describe('scanOpportunities', () => {
    it('should return NFT opportunities with correct structure', async () => {
      const opportunities = await scout.scanOpportunities();
      
      expect(opportunities).toHaveLength(2);
      opportunities.forEach(opp => {
        expect(opp).toHaveProperty('id');
        expect(opp).toHaveProperty('sector', 'NFT_FLOOR');
        expect(opp).toHaveProperty('title');
        expect(opp).toHaveProperty('description');
        expect(opp).toHaveProperty('expectedYieldStroops');
        expect(opp).toHaveProperty('minCapitalRequiredStroops');
        expect(opp).toHaveProperty('confidenceScore');
        expect(opp).toHaveProperty('targetEndpointOrAsset');
        expect(opp).toHaveProperty('payload');
        expect(opp.payload).toHaveProperty('collection');
        expect(opp.payload).toHaveProperty('tokenId');
        expect(opp.payload).toHaveProperty('floorPriceXlm');
        expect(opp.payload).toHaveProperty('listedPriceXlm');
        expect(opp.payload).toHaveProperty('rarityRank');
        expect(opp.payload).toHaveProperty('discountPercent');
        expect(opp.payload).toHaveProperty('expectedProfitStroops');
      });
    });
  });

  describe('executeNftFlip', () => {
    it('should execute NFT flip and return success with proof', async () => {
      const opportunities = await scout.scanOpportunities();
      const opp = opportunities[0];
      
      const result = await scout.executeNftFlip(opp);
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('earnedStroops', opp.expectedYieldStroops);
      expect(result).toHaveProperty('txProof');
      expect(typeof result.txProof).toBe('string');
    });
  });
});
