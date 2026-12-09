import { DataBroker, DataFeedPackage } from '../src/sectors/data-broker.js';

describe('DataBroker', () => {
  let broker: DataBroker;

  beforeEach(() => {
    broker = new DataBroker();
  });

  describe('scanOpportunities', () => {
    it('should return data opportunities with correct structure', async () => {
      const opportunities = await broker.scanOpportunities();
      
      expect(opportunities).toHaveLength(2);
      opportunities.forEach(opp => {
        expect(opp).toHaveProperty('id');
        expect(opp).toHaveProperty('sector', 'X402_DATA');
        expect(opp).toHaveProperty('title');
        expect(opp).toHaveProperty('description');
        expect(opp).toHaveProperty('expectedYieldStroops');
        expect(opp).toHaveProperty('minCapitalRequiredStroops', 0);
        expect(opp).toHaveProperty('confidenceScore');
        expect(opp).toHaveProperty('targetEndpointOrAsset');
        expect(opp).toHaveProperty('payload');
        expect(opp.payload).toHaveProperty('feedName');
        expect(opp.payload).toHaveProperty('source');
        expect(opp.payload).toHaveProperty('datapointsCount');
        expect(opp.payload).toHaveProperty('pricePerQueryStroops');
        expect(opp.payload).toHaveProperty('samplePayload');
      });
    });
  });

  describe('serveDataQuery', () => {
    it('should serve data query and return success with payment', async () => {
      const opportunities = await broker.scanOpportunities();
      const opp = opportunities[0];
      const queryCount = 5;
      
      const result = await broker.serveDataQuery(opp, queryCount);
      
      const feed = opp.payload as DataFeedPackage;
      const expectedEarnings = feed.pricePerQueryStroops * queryCount;
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('earnedStroops', expectedEarnings);
      expect(result).toHaveProperty('txProof');
      expect(typeof result.txProof).toBe('string');
    });
  });
});
